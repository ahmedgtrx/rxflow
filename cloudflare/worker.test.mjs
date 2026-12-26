import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import worker,{stagingGate} from './worker.mjs';

const origin='https://rxflow-d1-staging.01030469634ee.workers.dev';
const credential='Basic '+Buffer.from('staging:'+randomBytes(32).toString('base64url')).toString('base64');
const hash=createHash('sha256').update(credential).digest('hex');
const request=(route,authorization)=>new Request(origin+route,{headers:authorization?{Authorization:authorization}:{}});
test('private staging fails closed without explicit hash and exact origin',async()=>{
  assert.equal((await stagingGate(request('/'),{APP_ORIGIN:origin})).status,503);
  assert.equal((await stagingGate(request('/',credential),{APP_ORIGIN:'https://other.example',STAGING_AUTH_HASH:hash})).status,503);
  assert.equal((await stagingGate(request('/',credential),{APP_ORIGIN:origin,STAGING_AUTH_HASH:'invalid'})).status,503);
});
test('stage gate protects all assets/queries; outer credential does not authenticate a student',async()=>{
  let assetCalls=0;
  const env={APP_ORIGIN:origin,STAGING_PRIVATE:'true',STAGING_AUTH_HASH:hash,ASSETS:{async fetch(){assetCalls++;return new Response('fixture');}}};
  for(const route of ['/','/content/401/infographics.js','/api/auth/session','/api/query']){
    const response=await worker.fetch(request(route),env);assert.equal(response.status,401);assert.match(response.headers.get('cache-control'),/no-store/);
  }
  assert.equal(assetCalls,0);
  const valid=await worker.fetch(request('/content/401/infographics.js',credential),env);assert.equal(valid.status,200);assert.equal(assetCalls,1);assert.equal(valid.headers.get('Cache-Control'),'private, no-store');
  const session=await worker.fetch(request('/api/auth/session',credential),env);assert.deepEqual(await session.json(),{session:null});
  const start=await worker.fetch(request('/api/auth/start',credential),env);assert.equal(start.status,503); // no OAuth client configured
  const query=await worker.fetch(new Request(origin+'/api/query',{method:'POST',headers:{Authorization:credential,Origin:origin,'Content-Type':'application/json'},body:'{"operation":"select","table":"profiles","columns":"id"}'}),env);assert.equal(query.status,401);
});
