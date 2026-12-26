import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { handleAuth, authenticate, isOwner, isSemesterAdmin, requireCsrf, safeReturnPath, verifyGoogleIdToken, resolveGoogleUser } from './auth.mjs';

class LocalD1 {
  constructor() {
    this.db = new DatabaseSync(':memory:');
    this.db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,google_sub TEXT UNIQUE,email TEXT,full_name TEXT,avatar_url TEXT,created_at TEXT);
      CREATE TABLE profiles(id TEXT PRIMARY KEY,full_name TEXT,avatar_url TEXT,created_at TEXT,updated_at TEXT);
      CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,csrf_hash TEXT,expires_at TEXT,created_at TEXT);
      CREATE TABLE oauth_states(state_hash TEXT PRIMARY KEY,verifier TEXT,nonce TEXT,return_path TEXT,expires_at TEXT);
      CREATE TABLE site_admins(user_id TEXT PRIMARY KEY,semesters TEXT);`);
  }
  prepare(sql) {
    const local = this.db; let args = [];
    return {bind(...values) {args=values;return this;},async first(){return local.prepare(sql).get(...args)??null;},async run(){return local.prepare(sql).run(...args);}};
  }
  async batch(statements) {
    this.db.exec('BEGIN'); try {const values=[];for(const s of statements)values.push(await s.run());this.db.exec('COMMIT');return values;}catch(e){this.db.exec('ROLLBACK');throw e;}
  }
}
const origin = 'https://rxflow.example';
function setup() {
  const DB = new LocalD1();
  DB.db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run('imported-uuid','google-subject','old@example.test','Imported User','',new Date().toISOString());
  DB.db.prepare('INSERT INTO profiles VALUES(?,?,?,?,?)').run('imported-uuid','Imported User','',new Date().toISOString(),new Date().toISOString());
  return {DB,APP_ORIGIN:origin,GOOGLE_CLIENT_ID:'fixture-google-client',GOOGLE_CLIENT_SECRET:'fixture-not-real-secret',OWNER_USER_ID:'owner-uuid',ALLOW_NEW_USERS:'false'};
}
const request = (path, options={}) => new Request(origin+path,options);
const bytes = new TextEncoder();
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const keys = await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const publicKey = {...await crypto.subtle.exportKey('jwk',keys.publicKey),kid:'fixture-key',alg:'RS256',use:'sig'};
async function jwt(claims,header={alg:'RS256',kid:'fixture-key'}) {
  const payload=encode(header)+'.'+encode(claims);
  return payload+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,bytes.encode(payload))).toString('base64url');
}
const claims = (nonce,extra={}) => ({iss:'https://accounts.google.com',aud:'fixture-google-client',exp:Math.floor(Date.now()/1000)+600,iat:Math.floor(Date.now()/1000),sub:'google-subject',email:'new-address@example.test',email_verified:true,name:'Token Name',picture:'https://example.test/a.png',nonce,...extra});
const jwks = async url => {assert.equal(url,'https://www.googleapis.com/oauth2/v3/certs');return Response.json({keys:[publicKey]});};
function getCookie(response,name) {const line=response.headers.getSetCookie().find(value=>value.startsWith(name+'='));assert.ok(line);return line.split(';')[0];}
async function flow(env,extra={}) {
  const started=await handleAuth(request('/api/auth/start?next=library%3Fsemester%3D401'),env);
  assert.equal(started.status,303);
  const url=new URL(started.headers.get('Location'));assert.equal(url.hostname,'accounts.google.com');assert.equal(url.searchParams.get('code_challenge_method'),'S256');
  const state=url.searchParams.get('state');const nonce=url.searchParams.get('nonce');
  const stateCookie=getCookie(started,'__Host-rxflow_oauth');
  const cb=request('/api/auth/callback?code=fixture-code&state='+state,{headers:{Cookie:stateCookie}});
  const fetcher=async (target,options) => {
    if(target==='https://oauth2.googleapis.com/token') {
      assert.equal(options.body.get('code'),'fixture-code');assert.equal(options.body.get('redirect_uri'),origin+'/api/auth/callback');
      const pkce=Buffer.from(await crypto.subtle.digest('SHA-256',bytes.encode(options.body.get('code_verifier')))).toString('base64url');
      assert.equal(pkce,url.searchParams.get('code_challenge'));
      return Response.json({id_token:await jwt(claims(nonce,extra))});
    }
    return jwks(target);
  };
  return {response:await handleAuth(cb,env,fetcher),cb,fetcher,stateCookie};
}

test('safe return paths do not accept external, malformed, callback or arbitrary pages',()=>{
  for(const bad of ['//evil.test','https://evil.test','/\\evil.test','/%2f%2fevil.test','/api/auth/callback','/library/../../bad','/library\r\nLocation: https://evil.test']) assert.equal(safeReturnPath(bad),'/');
  assert.equal(safeReturnPath('library?semester=401&view=infographics#foo'),'/library?semester=401&view=infographics#foo');
});
test('OIDC code flow preserves existing UUID by immutable Google subject; one-time state and secure opaque session',async()=>{
  const env=setup();const {response,cb,fetcher}=await flow(env);assert.equal(response.status,303);assert.equal(response.headers.get('Location'),origin+'/auth-callback.html?next=library%3Fsemester%3D401');
  const line=response.headers.getSetCookie().find(v=>v.startsWith('__Host-rxflow_session='));for(const attr of ['Secure','HttpOnly','SameSite=Lax','Path=/'])assert.ok(line.includes(attr));
  const sessionCookie=getCookie(response,'__Host-rxflow_session');assert.equal(await handleAuth(cb,env,fetcher).then(r=>r.status),400);
  const sessionRequest=request('/api/auth/session',{headers:{Cookie:sessionCookie}});
  const result=await handleAuth(sessionRequest,env).then(r=>r.json());assert.equal(result.session.user.id,'imported-uuid');assert.equal(result.session.user.email,'old@example.test');assert.ok(result.session.csrf_token);
  const stored=env.DB.db.prepare('SELECT * FROM sessions').get();assert.notEqual(stored.token_hash,sessionCookie.split('=')[1]);assert.notEqual(stored.csrf_hash,result.session.csrf_token);
  assert.equal((await authenticate(sessionRequest,env)).id,'imported-uuid');
  assert.equal((await handleAuth(request('/api/auth/session'),env).then(r=>r.json())).session,null);
  const logout=(originValue,csrf)=>request('/api/auth/logout',{method:'POST',headers:{Cookie:sessionCookie,Origin:originValue,'X-CSRF-Token':csrf}});
  assert.equal((await handleAuth(logout('https://evil.test',result.session.csrf_token),env)).status,403);
  assert.equal((await handleAuth(logout(origin,'wrong'),env)).status,403);
  assert.equal((await handleAuth(logout(origin,result.session.csrf_token),env)).status,200);
  assert.equal(await authenticate(sessionRequest,env),null);
});
test('OAuth is bound to browser state; mismatched state does not reach Google',async()=>{
 const env=setup();const response=await handleAuth(request('/api/auth/start'),env);const state=new URL(response.headers.get('Location')).searchParams.get('state');
 const callback=request('/api/auth/callback?code=code&state='+state);const reply=await handleAuth(callback,env,()=>assert.fail('No network request'));assert.equal(reply.status,400);
});
test('reject unsigned/tampered JWT, wrong audience/issuer/nonce, expired and unverified email',async()=>{
 const nonce='nonce-fixture';const original=claims(nonce);assert.equal((await verifyGoogleIdToken(await jwt(original),'fixture-google-client',nonce,jwks)).sub,'google-subject');
 for(const altered of [{aud:'other'},{iss:'https://evil.test'},{nonce:'different'},{exp:1},{email_verified:false},{azp:'other'},{iat:Math.floor(Date.now()/1000)+500},{nbf:Math.floor(Date.now()/1000)+500}]){
   await assert.rejects(verifyGoogleIdToken(await jwt({...original,...altered}),'fixture-google-client',nonce,jwks),e=>e.status===401);
 }
 const valid=await jwt(original);const [a,,c]=valid.split('.');await assert.rejects(verifyGoogleIdToken(a+'.'+encode({...original,sub:'attacker'})+'.'+c,'fixture-google-client',nonce,jwks),e=>e.status===401);
 await assert.rejects(verifyGoogleIdToken(await jwt(original,{alg:'none',kid:'fixture-key'}),'fixture-google-client',nonce,jwks),e=>e.status===401);
});
test('new user creation explicitly gated; same-email subject collision cannot attach data or create duplicate',async()=>{
 const env=setup();await assert.rejects(resolveGoogleUser(env,claims('n',{sub:'unknown',email:'unknown@example.test'})),e=>e.status===403);
 env.ALLOW_NEW_USERS='true';await assert.rejects(resolveGoogleUser(env,claims('n',{sub:'unknown',email:'OLD@example.test'})),e=>e.status===403);
 const fresh=await resolveGoogleUser(env,claims('n',{sub:'unknown',email:'new@example.test'}));assert.notEqual(fresh.id,'imported-uuid');
 assert.equal((await resolveGoogleUser(env,claims('n',{sub:'unknown',email:'renamed@example.test'}))).id,fresh.id);
 assert.equal(env.DB.db.prepare('SELECT count(*) n FROM users').get().n,2);assert.equal(env.DB.db.prepare('SELECT count(*) n FROM profiles').get().n,2);
});
test('owner immutable UUID and scoped admin are independent of token email; malformed scopes fail closed',async()=>{
 const env=setup();env.DB.db.prepare('INSERT INTO site_admins VALUES(?,?)').run('admin-uuid','["401"]');
 env.DB.db.prepare('INSERT INTO site_admins VALUES(?,?)').run('global-admin',null);
 env.DB.db.prepare('INSERT INTO site_admins VALUES(?,?)').run('broken-admin','not json');
 assert.equal(isOwner({id:'other',email:'owner@example.test'},env),false);assert.equal(isOwner({id:'owner-uuid'},env),true);
 assert.equal(await isSemesterAdmin(env,{id:'owner-uuid'},'402'),true);assert.equal(await isSemesterAdmin(env,{id:'admin-uuid'},'401'),true);assert.equal(await isSemesterAdmin(env,{id:'admin-uuid'},'402'),false);
 assert.equal(await isSemesterAdmin(env,{id:'global-admin'},'402'),true);assert.equal(await isSemesterAdmin(env,{id:'global-admin'},'999'),false);assert.equal(await isSemesterAdmin(env,{id:'broken-admin'},'401'),false);
 assert.equal(await isSemesterAdmin(env,null,'401'),false);
 assert.throws(()=>requireCsrf(request('/api/write',{method:'POST'}),env,null),e=>e.status===401);
});
test('expired and duplicate session cookies fail closed',async()=>{
 const env=setup();const {response}=await flow(env);const sessionCookie=getCookie(response,'__Host-rxflow_session');const req=request('/api/auth/session',{headers:{Cookie:sessionCookie}});
 assert.equal(await authenticate(request('/api/auth/session',{headers:{Cookie:sessionCookie+'; '+sessionCookie}}),env),null);
 env.DB.db.exec("UPDATE sessions SET expires_at='2000-01-01T00:00:00.000Z'");assert.equal(await authenticate(req,env),null);
});