import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequest,academicPath} from '../functions/_middleware.js';
const origin='https://ahmedsayed.app';
const session='__Host-rxflow_session=synthetic-test-session';
function fixture(path,options={}) {
  const {method='GET',headers={},host=origin,enabled=true,status=204,assetStatus=200,throws=false}=options;
  const request=new Request(host+path,{method,headers});
  const calls=[];
  const env={RX_API_ENABLED:enabled?'true':'false',RX_API:{async fetch(check){
    calls.push(['auth',check]);if(throws)throw Error('binding failed');
    return new Response(status===204?null:'private service body must not be forwarded',{status,
      headers:{'Set-Cookie':'must-not-forward=1','X-Private':'secret-fixture'}});
  }}};
  const context={request,env,async next(assetRequest){calls.push(['next',assetRequest]);
    return new Response(request.method==='HEAD'||assetStatus===304?null:'academic fixture',{status:assetStatus,
      headers:{'Content-Type':'application/javascript','Cache-Control':'public,max-age=86400','Vary':'Accept-Encoding','ETag':'old-public-cache','Set-Cookie':'must-not-forward=1','Access-Control-Allow-Origin':'*',...(assetStatus===206?{'Content-Range':'bytes 0-15/100'}:{})}});
  }};
  return {calls,context,run:()=>onRequest(context)};
}
const privateResponse=r=>{
  assert.match(r.headers.get('Cache-Control'),/private.*no-store/);
  assert.equal(r.headers.get('CDN-Cache-Control'),'no-store');
  assert.equal(r.headers.get('Cloudflare-CDN-Cache-Control'),'no-store');
  assert.match(r.headers.get('Vary'),/Cookie/i);
  assert.equal(r.headers.get('Set-Cookie'),null);
  assert.equal(r.headers.get('Access-Control-Allow-Origin'),null);
  assert.equal(r.headers.get('Cross-Origin-Resource-Policy'),'same-origin');
};
test('all academic roots and encoded/dot/backslash/case aliases are protected',()=>{
  for(const path of ['/content','/content/','/content/401/mcqs.js','/assets/lecture-images/fig.png','/%63ontent/thing.js','/%2563ontent/file','/assets%2flecture-images/x','/assets%5clecture-images/x','//CONTENT/401/x','/foo/../content/a','/a/%2e%2e/assets/lecture-images/x','/content;param/x']) assert.equal(academicPath(path),true,path);
  for(const path of ['/','/library','/assets/creator/rxflow.mp4','/assets/audio/mcq-correct.mp3','/assets/rxflow-192.png','/assets/lecture-images-other/logo.png','/contented/file','/api/auth/asset','/js/core/auth.js']) assert.equal(academicPath(path),false,path);
  for(const path of ['/bad%2','/bad%E0%A4','/bad%00'])assert.equal(academicPath(path),null,path);
});
test('ordinary visitor cannot receive academic file, even direct HEAD and cache/range request',async()=>{
  for(const method of ['GET','HEAD']) for(const path of ['/content/401/catalog.js','/content/401/mcqs.js','/content/401/infographics.js','/assets/lecture-images/f.png','/%63ontent/402/catalog.js']){
    const f=fixture(path,{method,headers:{Range:'bytes=0-31','If-None-Match':'old-public-cache'}});const r=await f.run();
    assert.equal(r.status,401);privateResponse(r);assert.equal(f.calls.length,0);assert.equal(await r.text(),method==='HEAD'?'':'Sign in to access study materials');
  }
});
test('an authenticated session serves range/static assets, preserves MIME/status, strips validators, cookies and CORS',async()=>{
  const f=fixture('/content/401/lectures/t.js?cache=1',{headers:{Cookie:session,'Authorization':'untrusted','X-CSRF-Token':'untrusted','If-None-Match':'old','If-Modified-Since':'old','If-Range':'old',Range:'bytes=0-15'},assetStatus:206});
  const r=await f.run();assert.equal(r.status,206);assert.equal(await r.text(),'academic fixture');privateResponse(r);
  assert.equal(r.headers.get('Content-Type'),'application/javascript');assert.equal(r.headers.get('Content-Range'),'bytes 0-15/100');assert.equal(r.headers.get('ETag'),null);
  const [[kind,check],[kind2,asset]]=f.calls;assert.equal(kind,'auth');assert.equal(check.url,origin+'/api/auth/asset');assert.equal(check.method,'GET');assert.equal(check.headers.get('Cookie'),session);assert.equal(check.headers.get('Authorization'),null);
  assert.equal(kind2,'next');assert.equal(asset.url,origin+'/content/401/lectures/t.js?cache=1');assert.equal(asset.headers.get('Range'),'bytes=0-15');
  for(const h of ['Cookie','Authorization','X-CSRF-Token','If-None-Match','If-Modified-Since','If-Range']) assert.equal(asset.headers.get(h),null);
});
test('alternate host, disabled binding, revoked/expired session, unexpected service status, timeout and forbidden methods fail closed',async()=>{
  for(const [options,status] of [[{host:'https://rxflow-6sn.pages.dev'},404],[{host:'https://preview.rxflow-6sn.pages.dev'},404],[{enabled:false},503],[{status:401},401],[{status:200},503],[{status:403},503],[{status:503},503],[{throws:true},503],[{method:'POST'},405]]) {
    const f=fixture('/content/401/catalog.js',{headers:{Cookie:session},...options});const r=await f.run();assert.equal(r.status,status);privateResponse(r);assert.ok(!f.calls.some(([kind])=>kind==='next'));assert.ok(!(await r.text()).includes('private service body'));
  }
  const absent=fixture('/assets/lecture-images/x',{headers:{Cookie:session}});delete absent.context.env.RX_API;assert.equal((await absent.run()).status,503);
});
test('public UI/landing/intro and API proxy remain unchanged and do not touch authentication binding',async()=>{
  for(const path of ['/','/library','/assets/creator/rxflow.mp4','/assets/audio/mcq-wrong.mp3','/js/core/cloudflare-client.js','/api/query']){
    const f=fixture(path,{enabled:false});const r=await f.run();assert.equal(r.status,200);assert.deepEqual(f.calls,[['next',undefined]]);assert.equal(r.headers.get('Cache-Control'),'public,max-age=86400');
  }
});
test('same URL is checked again after sign-out; no previously authorized cache bypass',async()=>{
  const good=fixture('/content/401/infographics.js',{headers:{Cookie:session}});assert.equal((await good.run()).status,200);
  const gone=fixture('/content/401/infographics.js',{headers:{Cookie:session},status:401});assert.equal((await gone.run()).status,401);
  const anonymous=fixture('/content/401/infographics.js',{headers:{'If-None-Match':'old'}});assert.equal((await anonymous.run()).status,401);
  assert.equal(anonymous.calls.length,0);assert.equal(gone.calls.length,1);
});