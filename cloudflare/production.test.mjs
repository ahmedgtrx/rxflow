import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import worker from './worker.mjs';
import {onRequest} from '../functions/api/[[path]].js';

const origin='https://ahmedsayed.app';
const prod={APP_ORIGIN:origin,PRODUCTION_INTERNAL:'true',PRODUCTION_ENABLED:'false',PRODUCTION_WRITES_ENABLED:'false'};
const req=(path,options={})=>new Request(origin+path,options);
test('untoggled production API is unreachable and cannot touch D1',async()=>{
  const env={...prod,DB:{prepare:()=>{throw Error('DB must be unreachable');}}};
  for(const path of ['/','/api/auth/start','/api/auth/session','/api/query'])assert.equal((await worker.fetch(req(path),env)).status,503);
  let invoked=false;await worker.scheduled({}, {...env,ENABLE_PUSH_DELIVERY:'true'},{waitUntil(){invoked=true;}});assert.equal(invoked,false);
});
test('production read-only fence blocks new auth state; API-only worker never serves static files',async()=>{
  const env={...prod,PRODUCTION_ENABLED:'true',DB:{prepare:()=>{throw Error('Not authorized to access DB');}}};
  assert.equal((await worker.fetch(req('/api/auth/start'),env)).status,503);
  assert.equal((await worker.fetch(req('/api/auth/callback'),env)).status,503);
  assert.deepEqual(await (await worker.fetch(req('/api/auth/session'),env)).json(),{session:null});
  assert.equal((await worker.fetch(req('/library.html'),env)).status,404);
});
test('read-only production fence denies authenticated writes but permits owner read',async()=>{
  const token=randomBytes(32).toString('base64url');const hash=x=>createHash('sha256').update(x).digest('base64url');const csrf=hash('rxflow-csrf-v1:'+token);
  const env={...prod,PRODUCTION_ENABLED:'true',OWNER_USER_ID:'fixture-owner',DB:{prepare(sql){assert.match(sql,/FROM sessions/);return {bind(){return this;},async first(){return {id:'fixture-owner',email:'owner@example.invalid',csrf_hash:hash(csrf)};}};}}};
  const query=body=>worker.fetch(req('/api/query',{method:'POST',headers:{Origin:origin,Cookie:'__Host-rxflow_session='+token,'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)}),env);
  assert.equal((await query({operation:'insert',table:'lecture_progress',args:{}})).status,503);
  assert.equal((await query({operation:'rpc',rpc:'merge_mcq_answer',args:{}})).status,503);
  assert.deepEqual(await (await query({operation:'rpc',rpc:'is_site_owner',args:{}})).json(),{data:true,error:null});
});
test('Pages service proxy is host/path/explicit-production-enable constrained',async()=>{
  let called=0;const env={RX_API_ENABLED:'true',RX_API:{async fetch(){called++;return new Response('ok');}}};
  assert.equal((await onRequest({request:new Request('https://rxflow-6sn.pages.dev/api/query'),env})).status,404);
  assert.equal((await onRequest({request:req('/library.html'),env})).status,404);
  assert.equal((await onRequest({request:req('/api/query'),env:{...env,RX_API_ENABLED:'false'}})).status,503);
  assert.equal((await onRequest({request:req('/api/query'),env:{RX_API_ENABLED:'true'}})).status,503);
  assert.equal(called,0);
});
test('Pages proxy sends original same-origin request and returns exact service response',async()=>{
  const original=req('/api/query?x=1',{method:'POST',headers:{Origin:origin,Cookie:'fixture=example','X-CSRF-Token':'fixture','Content-Type':'application/json'},body:'{"fixture":true}'});
  const result=new Response(null,{status:303,headers:[['Location','https://accounts.google.com/'],['Set-Cookie','fixtureA=1; Secure; HttpOnly'],['Set-Cookie','fixtureB=2; Secure; HttpOnly'],['Cache-Control','no-store']]});
  const response=await onRequest({request:original,env:{RX_API_ENABLED:'true',RX_API:{async fetch(request){assert.equal(request,original);assert.equal(request.url,origin+'/api/query?x=1');assert.equal(request.headers.get('Origin'),origin);assert.equal(await request.text(),'{"fixture":true}');return result;}}}});
  assert.equal(response,result);assert.equal(response.status,303);assert.equal(response.headers.getSetCookie().length,2);
});

test('asset authorization returns status only; rejects absent session and foreign origin',async()=>{
  const token=randomBytes(32).toString('base64url');const hash=x=>createHash('sha256').update(x).digest('base64url');const csrf=hash('rxflow-csrf-v1:'+token);
  const env={...prod,PRODUCTION_ENABLED:'true',DB:{prepare(){return {bind(){return this;},async first(){return {id:'user',email:'fixture@example.invalid',csrf_hash:hash(csrf)}}};}}};
  assert.equal((await worker.fetch(req('/api/auth/asset'),env)).status,401);
  assert.equal((await worker.fetch(new Request('https://preview.example.invalid/api/auth/asset'),env)).status,403);
  const response=await worker.fetch(req('/api/auth/asset',{headers:{Cookie:'__Host-rxflow_session='+token}}),env);
  assert.equal(response.status,204);assert.equal(await response.text(),'');assert.equal(response.headers.get('Cache-Control'),'private, no-store');
});

test('separate production OAuth rate limiter rejects abusive requests without D1',async()=>{
  const env={...prod,PRODUCTION_ENABLED:'true',PRODUCTION_AUTH_ENABLED:'true',ALLOW_NEW_USERS:'false',PRODUCTION_RATE_LIMIT_REQUIRED:'true',DB:{prepare(){throw Error('unexpected DB request')}},AUTH_RATE_LIMIT:{limit:async({key})=>({success:false})}};
  const rejected=await worker.fetch(req('/api/auth/start',{headers:{'CF-Connecting-IP':'192.0.2.1'}}),env);assert.equal(rejected.status,429);assert.equal(rejected.headers.get('Retry-After'),'60');
  const missing=await worker.fetch(req('/api/auth/start'),{...env,AUTH_RATE_LIMIT:null});assert.equal(missing.status,503);
});
