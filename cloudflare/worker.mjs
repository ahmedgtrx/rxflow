import {handleAuth, authenticate, requireCsrf, isOwner, isSemesterAdmin, AuthError} from './auth.mjs';
import {handlePersonal} from './personal.mjs';
import {handleContent} from './content.mjs';
import {handlePush, runPush} from './push.mjs';

const operations = new Set(['select','insert','upsert','update','delete','rpc']);
const tableNames = new Set(['profiles','lecture_progress','topic_progress','assignment_progress','news_progress','mcq_answers','news_topics','news_items','news_imports','site_admins','assignments','exam_schedule']);
const names = new Set(['set_my_semester','is_site_owner','is_semester_admin','merge_mcq_answer','seed_news','reorder_topics','push_public_key','get_push_preferences','get_push_badge','save_push_subscription','remove_push_subscription','confirm_migrated_push_subscription']);
const readOnlyRpcs=new Set(['is_site_owner','is_semester_admin','push_public_key','get_push_preferences','get_push_badge']);
const headers = {'Strict-Transport-Security':'max-age=31536000','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const stagingHost='rxflow-d1-staging.01030469634ee.workers.dev';
const stagingHeaders={'Cache-Control':'private, no-store','Vary':'Authorization','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'};
function stagingEnabled(request,env){return env.STAGING_PRIVATE==='true'||new URL(request.url).hostname===stagingHost||env.APP_ORIGIN===`https://${stagingHost}`;}
export async function stagingGate(request,env){
  if(!stagingEnabled(request,env))return null;
  const hash=env.STAGING_AUTH_HASH;
  if(!/^[0-9a-f]{64}$/.test(hash??'')||new URL(request.url).origin!==env.APP_ORIGIN)
    return new Response('Private staging unavailable',{status:503,headers:stagingHeaders});
  const authorization=request.headers.get('Authorization')||'';
  let valid=false;
  if(/^Basic [A-Za-z0-9+/=]{16,512}$/.test(authorization)){
    const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(authorization)));
    const actual=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
    let difference=0;for(let i=0;i<64;i++)difference|=actual.charCodeAt(i)^hash.charCodeAt(i);valid=difference===0;
  }
  if(!valid)return new Response('Private staging only',{status:401,headers:{...stagingHeaders,'WWW-Authenticate':'Basic realm="RxFlow private staging", charset="UTF-8"'}});
  return null;
}
function response(data,status=200) {return new Response(JSON.stringify(data),{status,headers});}
function fail(status,message,code='22023') {return response({data:null,error:{message,code}},status);}
async function limited(env,name,key) {
  const binding=env[name];
  if(!binding?.limit) {
    if(env.PRODUCTION_RATE_LIMIT_REQUIRED==='true')throw new AuthError(503,'Request service temporarily unavailable');
    return false;
  }
  return !(await binding.limit({key})).success;
}
function rateDenied(){return new Response(JSON.stringify({data:null,error:{message:'Too many requests; retry shortly.',code:'RX429'}}),{status:429,headers:{...headers,'Retry-After':'60'}});}

function parseRequest(value) {
  if(!value||typeof value!=='object'||Array.isArray(value)||!operations.has(value.operation)) throw new AuthError(400,'Unsupported request');
  if(value.operation==='rpc'?!names.has(value.rpc):!tableNames.has(value.table)) throw new AuthError(400,'Unsupported request');
  const allowed=['operation','table','rpc','args','columns','filters','order','limit','offset','single','options'];
  if(Object.keys(value).some(key=>!allowed.includes(key))) throw new AuthError(400,'Unsupported request field');
  if(value.single!=null&&!['single','maybeSingle'].includes(value.single)) throw new AuthError(400,'Unsupported result shape');
  if(value.columns!=null&&(typeof value.columns!=='string'||value.columns.length>1024)) throw new AuthError(400,'Unsupported selection');
  if(value.limit!=null&&(!Number.isSafeInteger(value.limit)||value.limit<1||value.limit>1000)) throw new AuthError(400,'Invalid limit');
  if(value.offset!=null&&(!Number.isSafeInteger(value.offset)||value.offset<0||value.offset>1000000)) throw new AuthError(400,'Invalid offset');
  if(value.filters!=null&&!Array.isArray(value.filters)||value.order!=null&&!Array.isArray(value.order)) throw new AuthError(400,'Invalid filters or ordering');
  return value;
}
async function boundedBody(request) {
  const max=2*1024*1024;
  if(Number(request.headers.get('Content-Length'))>max) throw new AuthError(413,'Request too large');
  const reader=request.body?.getReader(); if(!reader) throw new AuthError(400,'Missing request body');
  const decoder=new TextDecoder('utf-8',{fatal:true}); let body='',size=0;
  try {
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw new AuthError(413,'Request too large');}body+=decoder.decode(value,{stream:true});}
    body+=decoder.decode(); return JSON.parse(body);
  } catch(error){if(error instanceof AuthError) throw error;throw new AuthError(400,'Invalid request body');}
}
export async function handleApi(request,env) {
  try {
    const path=new URL(request.url).pathname;
    // Asset authorization does not return identity or session token. The
    // Pages Function passes only the original browser Cookie to this internal service.
    if(path==='/api/auth/asset') {
      if(request.method!=='GET'||new URL(request.url).origin!==env.APP_ORIGIN)return fail(403,'Unknown endpoint','42501');
      if(!await authenticate(request,env))return fail(401,'Sign in required','42501');
      return new Response(null,{status:204,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
    }
    const writeFence=env.PRODUCTION_INTERNAL==='true'&&env.PRODUCTION_WRITES_ENABLED!=='true';
    // During the rollback window, allow existing sessions to read and log
    // out, but do not start a new OAuth flow or mutate academic data.
    if(writeFence&&(env.PRODUCTION_AUTH_ENABLED!=='true'||env.ALLOW_NEW_USERS==='true')&&['/api/auth/start','/api/auth/callback'].includes(path))return fail(503,'Sign-in temporarily paused. Please retry.','RX503');
    if(['/api/auth/start','/api/auth/callback'].includes(path)&&await limited(env,'AUTH_RATE_LIMIT','oauth:'+String(request.headers.get('CF-Connecting-IP')||'unknown').slice(0,64)))return rateDenied();
    const authResult=await handleAuth(request,env); if(authResult)return authResult;
    if(new URL(request.url).pathname!=='/api/query'||request.method!=='POST')return fail(404,'Unknown endpoint');
    if(new URL(request.url).origin!==env.APP_ORIGIN)return fail(403,'Unexpected request origin','42501');
    if(!request.headers.get('Content-Type')?.startsWith('application/json'))return fail(415,'JSON required');
    const user=await authenticate(request,env); requireCsrf(request,env,user);
    if(await limited(env,'QUERY_RATE_LIMIT','query:'+user.id))return rateDenied();
    const value=parseRequest(await boundedBody(request));
    if(writeFence&&value.operation!=='select'&&!(value.operation==='rpc'&&readOnlyRpcs.has(value.rpc)))return fail(503,'Changes are temporarily paused. Please retry.','RX503');
    if(value.operation==='rpc'&&value.rpc==='is_site_owner')return response({data:isOwner(user,env),error:null});
    if(value.operation==='rpc'&&value.rpc==='is_semester_admin')return response({data:await isSemesterAdmin(env,user,value.args?.p_semester),error:null});
    const db=env.DB, scope={...value,db,user,env,isOwner:isOwner(user,env),isAdmin:semester=>isSemesterAdmin(env,user,semester)};
    const result=await handlePersonal(scope)??await handleContent(scope)??await handlePush(scope);
    if(!result)return fail(400,'Unsupported request');
    // Domain errors deliberately match existing UI codes. SQL/runtime errors
    // never disclose private schema, row values or credentials to a browser.
    return response(result);
  } catch(error) {
    if(error instanceof AuthError)return fail(error.status,error.message,error.status===403||error.status===401?'42501':'22023');
    if(error?.status&&['22023','42501','P0002','PT409','23505','PGRST116'].includes(error.code))return fail(error.status,error.message,error.code);
    console.error('RxFlow query failed', error?.name??'Error');
    return fail(503,'Request could not be completed','RX503');
  }
}
export default {
  async fetch(request,env) {
    // The unpublished standalone production service must never expose a
    // partially loaded database, even if a binding is accidentally enabled.
    if(env.PRODUCTION_INTERNAL==='true'&&env.PRODUCTION_ENABLED!=='true')return fail(503,'Service temporarily unavailable','RX503');
    const denied=await stagingGate(request,env);if(denied)return denied;
    const result=new URL(request.url).pathname.startsWith('/api/')?await handleApi(request,env):env.ASSETS?await env.ASSETS.fetch(request):fail(404,'Unknown endpoint');
    if(!stagingEnabled(request,env)){
      if(env.PRODUCTION_INTERNAL==='true'){
        result.headers.set('Strict-Transport-Security','max-age=31536000');
        result.headers.set('X-Frame-Options','DENY');
        result.headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');
      }
      return result;
    }
    const privateResponse=new Response(result.body,result);for(const [key,value] of Object.entries(stagingHeaders))privateResponse.headers.set(key,value);return privateResponse;
  },
  async scheduled(_event,env,ctx){if(env.ENABLE_PUSH_DELIVERY==='true'&&(env.PRODUCTION_INTERNAL!=='true'||env.PRODUCTION_ENABLED==='true'&&env.PRODUCTION_WRITES_ENABLED==='true'))ctx.waitUntil(runPush(env,ctx));}
};
