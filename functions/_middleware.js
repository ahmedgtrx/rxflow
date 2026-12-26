// Authentication boundary for all academic static assets. Deploy with Pages
// Functions _routes include /* (and fail-CLOSED on quota exhaustion). The
// public UI still passes through untouched, without a Worker/D1 auth lookup.
import {addStaticSecurityHeaders} from '../cloudflare/static-policy.mjs';
const canonicalOrigin = 'https://ahmedsayed.app';
const academicRoots = new Set(['content', 'assets/lecture-images']);

function matched(path) {
  const segments=path.replace(/\\/g,'/').split('/').filter(Boolean).map(part=>part.split(';',1)[0].toLowerCase());
  const starts=parts=>academicRoots.has(parts[0]??'')||academicRoots.has(parts.slice(0,2).join('/'));
  if(starts(segments)) return true;
  const clean=[];
  for(const part of segments){
    if(!part||part==='.')continue;
    if(part==='..')clean.pop();else clean.push(part);
  }
  return starts(clean);
}

// Return true for protected, false for public, and null for malformed or
// excessively nested encodings. Check all decoding layers conservatively;
// the edge router and static asset service may normalize differently.
export function academicPath(pathname) {
  if(typeof pathname!=='string'||pathname.length>8192||!pathname.startsWith('/'))return null;
  let path=pathname;
  for(let level=0;level<8;level++){
    if(/[\x00-\x1f\x7f]/.test(path))return null;
    if(matched(path))return true;
    if(!/%[\da-f]{2}/i.test(path))return path.includes('%')?null:false;
    try {path=decodeURIComponent(path);} catch {return null;}
  }
  return null;
}

function privateHeaders(source) {
  const h=addStaticSecurityHeaders(source);
  h.set('Cache-Control','private, no-store, max-age=0');
  h.set('Cloudflare-CDN-Cache-Control','no-store');
  h.set('CDN-Cache-Control','no-store');
  h.set('X-Content-Type-Options','nosniff');
  h.set('X-Robots-Tag','noindex, nofollow');
  h.set('Cross-Origin-Resource-Policy','same-origin'); // blocks credentialed cross-origin embedding, including sibling hosts
  h.set('Referrer-Policy','no-referrer');
  const vary=(h.get('Vary')??'').split(',').map(item=>item.trim()).filter(Boolean);
  if(!vary.some(item=>item==='*'||item.toLowerCase()==='cookie'))vary.push('Cookie');
  h.set('Vary',vary.join(', '));
  // Never let an old public response validator be reused after sign-out.
  for(const name of ['ETag','Last-Modified','Age','Set-Cookie','Access-Control-Allow-Origin','Access-Control-Allow-Credentials','Access-Control-Expose-Headers'])h.delete(name);
  return h;
}
function deny(request,status,message,extra={}) {
  const headers=privateHeaders({'Content-Type':'text/plain; charset=utf-8',...extra});
  return new Response(request.method==='HEAD'?null:message,{status,headers});
}

export async function onRequest(context) {
  const {request,env}=context;
  const url=new URL(request.url);
  const protectedPath=academicPath(url.pathname);
  if(protectedPath===null)return deny(request,400,'Invalid path');
  // Never run an academic auth check for public pages, UI assets, or the API
  // proxy. The API route has its own explicit service binding checks.
  if(!protectedPath){
    const response=await context.next();
    // API proxy response must preserve multiple Set-Cookie and redirects as-is.
    if(url.pathname==='/api'||url.pathname.startsWith('/api/'))return response;
    return new Response(request.method==='HEAD'?null:response.body,{status:response.status,statusText:response.statusText,headers:addStaticSecurityHeaders(response.headers)});
  }
  if(url.origin!==canonicalOrigin)return deny(request,404,'Not found');
  if(request.method!=='GET'&&request.method!=='HEAD')return deny(request,405,'Method not allowed',{'Allow':'GET, HEAD'});
  if(env.RX_API_ENABLED!=='true'||typeof env.RX_API?.fetch!=='function')return deny(request,503,'Study materials temporarily unavailable');
  const cookie=request.headers.get('Cookie')??'';
  // No cookie means no session, and avoids wasting a D1 request for visitors.
  if(!/(?:^|;\s*)__Host-rxflow_session=/.test(cookie))return deny(request,401,'Sign in to access study materials');
  try {
    // The only service response accepted is 204; neither user identity nor
    // its CSRF credential is transferred to the browser or static asset server.
    const check=await env.RX_API.fetch(new Request(canonicalOrigin+'/api/auth/asset',{
      method:'GET',headers:{Cookie:cookie,'Cache-Control':'no-store'},redirect:'manual'
    }));
    if(check.status===401)return deny(request,401,'Sign in to access study materials');
    if(check.status!==204)return deny(request,503,'Study materials temporarily unavailable');
    const headers=new Headers(request.headers);
    for(const name of ['Cookie','Authorization','X-CSRF-Token','If-None-Match','If-Modified-Since','If-Range'])headers.delete(name);
    headers.set('Cache-Control','no-cache, no-store');
    // Keep Range/HEAD and all content type/status details. No private data
    // comes from the service binding; only the authorized file is returned.
    const asset=await context.next(new Request(request,{headers}));
    return new Response(request.method==='HEAD'?null:asset.body,{status:asset.status,statusText:asset.statusText,headers:privateHeaders(asset.headers)});
  }catch {
    return deny(request,503,'Study materials temporarily unavailable');
  }
}