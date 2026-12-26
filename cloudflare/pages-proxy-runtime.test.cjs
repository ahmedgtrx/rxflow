// Optional actual-workerd integration: first compile Pages Functions with
// wrangler pages functions build (see PRODUCTION-ROLLOUT.md), then run this
// script with MINIFLARE_PATH set if not installed locally. Synthetic data only.
const assert=require('node:assert/strict');const {createHash,randomBytes}=require('node:crypto');const fs=require('node:fs/promises');const path=require('node:path');
const {Miniflare,convertV4MiniflareOptions}=require(process.env.MINIFLARE_PATH||'miniflare');
const root=path.resolve(__dirname,'..'),origin='https://ahmedsayed.app';
async function main(){
  const files=['cloudflare/worker.mjs','cloudflare/auth.mjs','cloudflare/personal.mjs','cloudflare/content.mjs','cloudflare/push.mjs','supabase/functions/send-push/delivery.mjs'];
  const options={workers:[
    {name:'pages-proxy-fixture',compatibilityDate:'2026-12-26',modules:true,scriptPath:path.join(root,'.wrangler/pages-proxy-build/index.js'),bindings:{RX_API_ENABLED:'true'},serviceBindings:{RX_API:'production-api-fixture',ASSETS:async()=>new Response('fixture static origin')}},
    {name:'production-api-fixture',compatibilityDate:'2026-12-26',modulesRoot:root,modules:await Promise.all(files.map(async file=>({type:'ESModule',path:path.join(root,file),contents:await fs.readFile(path.join(root,file),'utf8')}))),d1Databases:{DB:'rxflow-prod-fixture'},bindings:{APP_ORIGIN:origin,PRODUCTION_INTERNAL:'true',PRODUCTION_ENABLED:'true',PRODUCTION_WRITES_ENABLED:'true',ALLOW_NEW_USERS:'false',ENABLE_PUSH_DELIVERY:'false',GOOGLE_CLIENT_ID:'fixture-only',GOOGLE_CLIENT_SECRET:'fixture-only'}}
  ]};
  const mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
  try{
    const db=await mf.getD1Database('DB','production-api-fixture');
    const schema=await fs.readFile(path.join(root,'cloudflare/migrations/0001_rxflow.sql'),'utf8');
    const statements=schema.replace(/^\s*--.*$/gm,'').split(/;(?=\s*(?:CREATE|PRAGMA|$))/i).map(s=>s.trim()).filter(Boolean);
    for(const sql of statements)await db.prepare(sql).run();
    const asset=await mf.dispatchFetch(origin+'/library.html');assert.equal(asset.status,200);assert.equal(await asset.text(),'fixture static origin');
    const secret='/content/402/fixture.js';
    const anon=await mf.dispatchFetch(origin+secret);assert.equal(anon.status,401);
    const alt=await mf.dispatchFetch('https://rxflow-6sn.pages.dev'+secret);assert.equal(alt.status,404);
    const user='00000000-0000-0000-0000-000000000001',token=randomBytes(32).toString('base64url');
    const hash=x=>createHash('sha256').update(x).digest('base64url'), csrf=hash('rxflow-csrf-v1:'+token), stamp=new Date(Date.now()+3600000).toISOString();
    await db.prepare('INSERT INTO users(id,google_sub,email) VALUES(?,?,?)').bind(user,'fixture-sub','student@example.invalid').run();
    await db.prepare('INSERT INTO sessions(token_hash,user_id,csrf_hash,expires_at,created_at) VALUES(?,?,?,?,?)').bind(hash(token),user,hash(csrf),stamp,new Date().toISOString()).run();
    const signed=await mf.dispatchFetch(origin+secret,{headers:{Cookie:'__Host-rxflow_session='+token}});assert.equal(signed.status,200);assert.equal(await signed.text(),'fixture static origin');assert.match(signed.headers.get('Cache-Control'),/private.*no-store/);
    await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(hash(token)).run();
    const revoked=await mf.dispatchFetch(origin+secret,{headers:{Cookie:'__Host-rxflow_session='+token}});assert.equal(revoked.status,401);
    const start=await mf.dispatchFetch(origin+'/api/auth/start?next=library%3Fsemester%3D402',{redirect:'manual'});assert.equal(start.status,303);
    const location=new URL(start.headers.get('Location'));assert.equal(location.hostname,'accounts.google.com');assert.equal(location.searchParams.get('redirect_uri'),origin+'/api/auth/callback');assert.equal(location.searchParams.get('scope'),'openid email profile');assert.equal(location.searchParams.get('code_challenge_method'),'S256');assert.ok(start.headers.getSetCookie().some(v=>v.startsWith('__Host-rxflow_oauth=')&&v.includes('HttpOnly')));
    const session=await mf.dispatchFetch(origin+'/api/auth/session');assert.deepEqual(await session.json(),{session:null});
    const query=await mf.dispatchFetch(origin+'/api/query',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{"operation":"select","table":"profiles","columns":"id"}'});assert.equal(query.status,401);
    const preview=await mf.dispatchFetch('https://rxflow-6sn.pages.dev/api/auth/session');assert.equal(preview.status,404);
    console.log('Actual bundled Pages function + workerd internal service binding: static fallback, exact apex OAuth callback, state cookie, auth requirement, preview rejected PASS');
  }finally{await mf.dispose();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
