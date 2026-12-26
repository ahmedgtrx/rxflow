// Google OpenID Connect authorization-code flow (PKCE S256, state, nonce).
// References: https://developers.google.com/identity/openid-connect/openid-connect
// D1 state consumption uses DELETE ... RETURNING, not a read/delete race.
const SESSION_COOKIE = '__Host-rxflow_session';
const STATE_COOKIE = '__Host-rxflow_oauth';
const SESSION_SECONDS = 7 * 24 * 60 * 60;
const STATE_SECONDS = 10 * 60;
const SEMESTERS = new Set(['101','102','201','202','301','302','401','402','501','502']);
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const GOOGLE_ISSUERS = new Set(['https://accounts.google.com','accounts.google.com']);
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';

export class AuthError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function b64url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function decode64(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value) || value.length % 4 === 1) throw new AuthError(401, 'Invalid identity token');
  return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4)), c => c.charCodeAt(0));
}
function randomToken() { return b64url(crypto.getRandomValues(new Uint8Array(32))); }
async function hash(value) { return b64url(await crypto.subtle.digest('SHA-256', encoder.encode(value))); }
async function csrfFor(token) { return hash('rxflow-csrf-v1:' + token); }
function equal(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let mismatch = 0; for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}
function iso(seconds = 0) { return new Date(Date.now() + seconds * 1000).toISOString(); }
function cookieValue(request, name) {
  const parts = (request.headers.get('Cookie') || '').split(';').map(part => part.trim());
  const matches = parts.filter(part => part.startsWith(name + '='));
  if (matches.length !== 1) return null;
  const token = matches[0].slice(name.length + 1);
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}
function cookie(name, token, seconds) {
  return `${name}=${token}; Path=/; Max-Age=${seconds}; Secure; HttpOnly; SameSite=Lax`;
}
function headers() { return new Headers({'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}); }
function json(data, status = 200, extraCookies = []) {
  const h = headers(); h.set('Content-Type','application/json; charset=utf-8');
  for (const value of extraCookies) h.append('Set-Cookie',value);
  return new Response(JSON.stringify(data),{status,headers:h});
}
function redirect(url, cookies = []) {
  const h = headers(); h.set('Location',url); for (const value of cookies) h.append('Set-Cookie',value);
  return new Response(null,{status:303,headers:h});
}
function appOrigin(env) {
  let url; try { url = new URL(env.APP_ORIGIN); } catch { throw new AuthError(503,'Authentication is not configured'); }
  if (url.protocol !== 'https:' || url.origin !== env.APP_ORIGIN) throw new AuthError(503,'Authentication is not configured');
  return url.origin;
}
export function safeReturnPath(value) {
  if (typeof value !== 'string' || value.length > 2048 || /[\\\r\n\u0000-\u001f]/.test(value)) return '/';
  const path = value.startsWith('/') ? value : '/' + value;
  // Reject alternate hosts, encoded path tricks, and auth callback destinations.
  const match = /^\/(home|library|lecture|news|exams|exam-practice|profile)(\.html)?(?:[?#]|$)/.exec(path);
  return match ? path : '/';
}
function validateConfig(env) {
  const origin = appOrigin(env);
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) throw new AuthError(503,'Authentication is not configured');
  return { origin, redirectUri: origin + '/api/auth/callback' };
}

// Key selection is restricted to Google's fixed HTTPS JWKS endpoint, never a
// caller-controlled URL or key. RS256 only, and all critical claims are checked.
export async function verifyGoogleIdToken(token, clientId, nonce, fetcher = fetch, now = Math.floor(Date.now()/1000)) {
  if (typeof token !== 'string' || token.length > 20000) throw new AuthError(401,'Invalid identity token');
  const parts = token.split('.'); if (parts.length !== 3) throw new AuthError(401,'Invalid identity token');
  let header, claims;
  try { header = JSON.parse(decoder.decode(decode64(parts[0]))); claims = JSON.parse(decoder.decode(decode64(parts[1]))); }
  catch { throw new AuthError(401,'Invalid identity token'); }
  if (!header || header.alg !== 'RS256' || typeof header.kid !== 'string' || header.kid.length > 256 || header.crit || !claims) throw new AuthError(401,'Invalid identity token');
  const keysResponse = await fetcher(JWKS_URL, { redirect: 'error', signal: AbortSignal.timeout(10000) });
  if (!keysResponse.ok) throw new AuthError(503,'Identity verification unavailable');
  const {keys} = await keysResponse.json();
  const matches = Array.isArray(keys) ? keys.filter(key => key.kid === header.kid && key.kty === 'RSA' && (!key.alg || key.alg === 'RS256') && (!key.use || key.use === 'sig')) : [];
  if (matches.length !== 1) throw new AuthError(401,'Invalid identity token');
  let valid = false;
  try {
    const key = await crypto.subtle.importKey('jwk', matches[0], {name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode64(parts[2]),encoder.encode(parts[0]+'.'+parts[1]));
  } catch { /* Invalid signature or key */ }
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!valid || !GOOGLE_ISSUERS.has(claims.iss) || !aud.includes(clientId) ||
      (aud.length > 1 && claims.azp !== clientId) || (claims.azp && claims.azp !== clientId) ||
      !Number.isFinite(claims.exp) || claims.exp <= now || !Number.isFinite(claims.iat) || claims.iat > now + 60 ||
      (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now + 60)) || !equal(claims.nonce,nonce) ||
      typeof claims.sub !== 'string' || !claims.sub.length || claims.sub.length > 255 ||
      claims.email_verified !== true || typeof claims.email !== 'string' || claims.email.length > 320 || !claims.email.includes('@')) {
    throw new AuthError(401,'Invalid identity token');
  }
  return claims;
}
function bounded(value, limit) { return typeof value === 'string' ? value.slice(0, limit) : ''; }
function safeAvatar(value) { try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? bounded(value,2048) : ''; } catch { return ''; } }
export async function resolveGoogleUser(env, claims) {
  let user = await env.DB.prepare('SELECT id, email, full_name, avatar_url FROM users WHERE google_sub = ?').bind(claims.sub).first();
  if (user) return user; // Preserve imported UUID and profile. Never link by email.
  if (env.ALLOW_NEW_USERS !== 'true') throw new AuthError(403,'This account has not been migrated');
  const id = crypto.randomUUID(); const name = bounded(claims.name, 300); const avatar = safeAvatar(claims.picture); const ts = iso().replace('Z','000Z');
  // Block known-email collisions rather than silently duplicate/link an old user.
  // A concurrent login with the same Google subject uses the winner's original ID.
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO users (id,google_sub,email,full_name,avatar_url,created_at)
      SELECT ?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM users WHERE lower(email)=lower(?)) ON CONFLICT DO NOTHING`)
      .bind(id,claims.sub,claims.email,name,avatar,ts,claims.email),
    env.DB.prepare(`INSERT INTO profiles (id,full_name,avatar_url,created_at,updated_at)
      SELECT id,full_name,avatar_url,?,? FROM users WHERE google_sub=? ON CONFLICT(id) DO NOTHING`).bind(ts,ts,claims.sub)
  ]);
  user = await env.DB.prepare('SELECT id, email, full_name, avatar_url FROM users WHERE google_sub = ?').bind(claims.sub).first();
  if (!user) throw new AuthError(403,'Account migration requires review');
  return user;
}
async function start(request, env) {
  const { redirectUri } = validateConfig(env);
  const state = randomToken(), verifier = randomToken(), nonce = randomToken();
  const next = safeReturnPath(new URL(request.url).searchParams.get('next'));
  await env.DB.batch([
    env.DB.prepare('DELETE FROM oauth_states WHERE expires_at <= ?').bind(iso()),
    env.DB.prepare('INSERT INTO oauth_states (state_hash,verifier,nonce,return_path,expires_at) VALUES (?,?,?,?,?)')
      .bind(await hash(state),verifier,nonce,next,iso(STATE_SECONDS))
  ]);
  const auth = new URL(AUTH_URL);
  auth.search = new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID, redirect_uri:redirectUri,response_type:'code',scope:'openid email profile',state,nonce,code_challenge:await hash(verifier),code_challenge_method:'S256'});
  return redirect(auth.href,[cookie(STATE_COOKIE,state,STATE_SECONDS)]);
}
async function callback(request,env, fetcher) {
  const {origin,redirectUri} = validateConfig(env);
  const params = new URL(request.url).searchParams;
  const state = params.get('state'), code = params.get('code');
  if (!state || !equal(state,cookieValue(request,STATE_COOKIE)) || !code || code.length > 8192 || params.has('error')) throw new AuthError(400,'Invalid authorization response');
  const saved = await env.DB.prepare('DELETE FROM oauth_states WHERE state_hash=? AND expires_at>? RETURNING verifier,nonce,return_path').bind(await hash(state),iso()).first();
  if (!saved) throw new AuthError(400,'Authorization expired or already used');
  const response = await fetcher(TOKEN_URL,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,code,code_verifier:saved.verifier,grant_type:'authorization_code',redirect_uri:redirectUri}),redirect:'error',signal:AbortSignal.timeout(15000)});
  if (!response.ok) throw new AuthError(401,'Authorization failed');
  const token = await response.json();
  const claims = await verifyGoogleIdToken(token.id_token,env.GOOGLE_CLIENT_ID,saved.nonce,fetcher);
  const user = await resolveGoogleUser(env,claims);
  const sessionToken = randomToken();
  const sessionHash = await hash(sessionToken), csrfHash = await hash(await csrfFor(sessionToken));
  const previous = cookieValue(request,SESSION_COOKIE);
  const statements = [env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(iso())];
  if (previous) statements.push(env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await hash(previous)));
  statements.push(env.DB.prepare('INSERT INTO sessions (token_hash,user_id,csrf_hash,expires_at,created_at) VALUES (?,?,?,?,?)').bind(sessionHash,user.id,csrfHash,iso(SESSION_SECONDS),iso()));
  await env.DB.batch(statements);
  const next = safeReturnPath(saved.return_path);
  // Use the normal frontend callback so onboarding/default routes remain owned by it.
  const target = new URL('/auth-callback.html',origin);
  if (next !== '/') target.searchParams.set('next',next.slice(1));
  return redirect(target.href,[cookie(STATE_COOKIE,'',0),cookie(SESSION_COOKIE,sessionToken,SESSION_SECONDS)]);
}
export async function authenticate(request,env) {
  const token = cookieValue(request,SESSION_COOKIE); if (!token) return null;
  const tokenHash = await hash(token);
  const row = await env.DB.prepare(`SELECT u.id,u.email,u.full_name,u.avatar_url,s.csrf_hash FROM sessions s
      JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?`).bind(tokenHash,iso()).first();
  if (!row) return null;
  const csrf = await csrfFor(token);
  if (!equal(await hash(csrf),row.csrf_hash)) return null;
  return {id:row.id,email:row.email,full_name:row.full_name,avatar_url:row.avatar_url,csrf,tokenHash};
}
export function requireCsrf(request,env,session) {
  if (!session) throw new AuthError(401,'Sign in required');
  if (request.headers.get('Origin') !== appOrigin(env) || !equal(request.headers.get('X-CSRF-Token'),session.csrf)) throw new AuthError(403,'Request verification failed');
}
export function isOwner(session,env) { return Boolean(session?.id && env.OWNER_USER_ID && session.id === env.OWNER_USER_ID); }
export async function isSemesterAdmin(env,session,semester) {
  if (!session || !SEMESTERS.has(semester)) return false;
  if (isOwner(session,env)) return true;
  const row = await env.DB.prepare('SELECT semesters FROM site_admins WHERE user_id=?').bind(session.id).first();
  if (!row) return false;
  if (row.semesters === null) return true;
  try { const list = JSON.parse(row.semesters); return Array.isArray(list) && list.includes(semester); } catch { return false; }
}
export async function handleAuth(request,env,fetcher = fetch) {
  const route = new URL(request.url).pathname;
  if (!route.startsWith('/api/auth/')) return null;
  try {
    if (new URL(request.url).origin !== appOrigin(env)) throw new AuthError(403,'Unexpected request origin');
    if (route === '/api/auth/start' && request.method === 'GET') return await start(request,env);
    if (route === '/api/auth/callback' && request.method === 'GET') return await callback(request,env,fetcher);
    if (route === '/api/auth/session' && request.method === 'GET') {
      const session = await authenticate(request,env);
      return json({session: session ? {user:{id:session.id,email:session.email,user_metadata:{full_name:session.full_name,avatar_url:session.avatar_url}},csrf_token:session.csrf} : null});
    }
    if (route === '/api/auth/logout' && request.method === 'POST') {
      const session = await authenticate(request,env); requireCsrf(request,env,session);
      await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(session.tokenHash).run();
      return json({ok:true},200,[cookie(SESSION_COOKIE,'',0),cookie(STATE_COOKIE,'',0)]);
    }
    return json({error:'Unknown authentication route or method'},404);
  } catch (error) {
    const status = error instanceof AuthError ? error.status : 503;
    const message = error instanceof AuthError ? error.message : 'Authentication unavailable';
    return json({error:message},status,route === '/api/auth/callback' ? [cookie(STATE_COOKIE,'',0)] : []);
  }
}
