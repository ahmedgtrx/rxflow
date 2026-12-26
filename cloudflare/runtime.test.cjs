// Opt-in integration runner: node cloudflare/runtime.test.cjs, with
// MINIFLARE_PATH and PLAYWRIGHT_PATH set if not installed in node_modules.
// Uses actual workerd D1 and the staged static build. Never connects real DB.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {Miniflare,convertV4MiniflareOptions}=require(process.env.MINIFLARE_PATH||'miniflare');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const {createHash,randomBytes,randomUUID}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const port=Number(process.env.RXFLOW_TEST_PORT||8767),origin=`https://127.0.0.1:${port}`;
const hash=text=>createHash('sha256').update(text).digest('base64url');
const password=randomBytes(32).toString('base64url');
const authorization='Basic '+Buffer.from('staging:'+password).toString('base64');
const stageHash=createHash('sha256').update(authorization).digest('hex');
const now=()=>new Date().toISOString();
const names=['student','other','admin','owner'];
const ids=Object.fromEntries(names.map(name=>[name,randomUUID()]));
const tokens=Object.fromEntries(names.map(name=>[name,randomBytes(32).toString('base64url')]));
const headers=name=>({'Cookie':`__Host-rxflow_session=${tokens[name]}`,'Origin':origin,'Content-Type':'application/json','X-CSRF-Token':hash('rxflow-csrf-v1:'+tokens[name]),Authorization:authorization});

async function run(){
  // Resolve module graph explicitly. Static file binding is local read-only;
  // the Worker itself executes within workerd, including D1 batch operations.
  const moduleFiles=['cloudflare/worker.mjs','cloudflare/auth.mjs','cloudflare/personal.mjs','cloudflare/content.mjs','cloudflare/push.mjs','supabase/functions/send-push/delivery.mjs'];
  const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};
  const dist=path.join(root,'dist');
  // Stand-in Google endpoints run outside workerd only in this fixture. A
  // fresh RSA key signs a real OIDC JWT; no actual Google credentials/network.
  const oidcKey=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
  const jwk={...await crypto.subtle.exportKey('jwk',oidcKey.publicKey),kid:'fixture',alg:'RS256',use:'sig'};
  let oidcExpected=null;
  async function mockGoogle(request){
    if(request.url==='https://www.googleapis.com/oauth2/v3/certs')return Response.json({keys:[jwk]});
    if(request.url!=='https://oauth2.googleapis.com/token'||!oidcExpected)return new Response('Fixture blocked outbound request',{status:403});
    const params=new URLSearchParams(await request.text());
    assert.equal(params.get('code'),'fixture-code');assert.equal(params.get('redirect_uri'),origin+'/api/auth/callback');assert.equal(params.get('client_id'),'fixture-google');assert.equal(hash(params.get('code_verifier')),oidcExpected.challenge);
    const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
    const time=Math.floor(Date.now()/1000),jwt=b64({alg:'RS256',kid:'fixture'})+'.'+b64({iss:'https://accounts.google.com',aud:'fixture-google',iat:time,exp:time+180,nonce:oidcExpected.nonce,sub:'google-student',email:'changed@example.invalid',email_verified:true,name:'Fixture login'});
    const signature=Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',oidcKey.privateKey,new TextEncoder().encode(jwt))).toString('base64url');
    return Response.json({id_token:jwt+'.'+signature});
  }
  const options={https:true,host:'127.0.0.1',port,workers:[{name:'rxflow-synthetic',compatibilityDate:'2026-12-26',modulesRoot:root,
    modules:await Promise.all(moduleFiles.map(async file=>({type:'ESModule',path:path.join(root,file),contents:await fs.readFile(path.join(root,file),'utf8')}))),
    d1Databases:{DB:'rxflow-test'},
    outboundService:mockGoogle,
    bindings:{APP_ORIGIN:origin,OWNER_USER_ID:ids.owner,GOOGLE_CLIENT_ID:'fixture-google',GOOGLE_CLIENT_SECRET:'not-a-real-secret',ALLOW_NEW_USERS:'false',ENABLE_PUSH_DELIVERY:'false',STAGING_PRIVATE:'true',STAGING_AUTH_HASH:stageHash},
    serviceBindings:{ASSETS:async request=>{
      let filename=new URL(request.url).pathname.slice(1)||'index.html';
      if(!path.extname(filename))filename+='.html';
      const file=path.resolve(dist,filename);
      if(!file.startsWith(dist+path.sep)||!mime[path.extname(file)])return new Response('Not found',{status:404});
      try{return new Response(await fs.readFile(file),{headers:{'Content-Type':mime[path.extname(file)]}});}catch{return new Response('Not found',{status:404});}
    }}}]
  };
  const miniflare=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
  let browser;
  try{
    const db=await miniflare.getD1Database('DB');
    const schema=await fs.readFile(path.join(root,'cloudflare/migrations/0001_rxflow.sql'),'utf8');
    // D1 exec() splits statements at newlines. Submit statements including
    // CREATE TRIGGER ... END as a single line without SQL comments.
    const statements=schema.replace(/^\s*--.*$/gm,'').split(/;(?=\s*(?:CREATE|PRAGMA|$))/i).map(s=>s.trim()).filter(Boolean);
    for(const statement of statements)await db.prepare(statement).run();
    for(const name of names){
      await db.prepare('INSERT INTO users(id,google_sub,email,full_name) VALUES(?,?,?,?)').bind(ids[name],`google-${name}`,`${name}@example.invalid`,name).run();
      await db.prepare('INSERT INTO profiles(id,semester,full_name) VALUES(?,?,?)').bind(ids[name],'401',name).run();
      await db.prepare('INSERT INTO sessions(token_hash,user_id,csrf_hash,expires_at,created_at) VALUES(?,?,?,?,?)').bind(hash(tokens[name]),ids[name],hash(hash('rxflow-csrf-v1:'+tokens[name])),new Date(Date.now()+86400000).toISOString(),now()).run();
    }
    await db.prepare('INSERT INTO site_admins(user_id,semesters) VALUES (?,?)').bind(ids.admin,'["401"]').run();
    await db.prepare('INSERT INTO news_imports(semester) VALUES (?)').bind('401').run();
    await db.prepare('INSERT INTO news_topics(id,semester,kind,subject_id,title,position) VALUES (?,?,?,?,?,?)').bind('fixture-topic','401','lecture','med401','Fixture covered topic',1).run();
    const query=async(name,body,override={})=>{const res=await miniflare.dispatchFetch(origin+'/api/query',{method:'POST',headers:{...headers(name),...override},body:JSON.stringify(body)});return {status:res.status,...await res.json()};};
    for(const route of ['/','/library.html','/content/401/infographics.js','/api/auth/session']){
      const denied=await miniflare.dispatchFetch(origin+route);assert.equal(denied.status,401);assert.equal(denied.headers.get('Cache-Control'),'private, no-store');
      const invalid=await miniflare.dispatchFetch(origin+route,{headers:{Authorization:'Basic '+Buffer.from('staging:wrong-password').toString('base64')}});assert.equal(invalid.status,401);
      const allowed=await miniflare.dispatchFetch(origin+route,{headers:{Authorization:authorization}});assert.equal(allowed.status,200);assert.equal(allowed.headers.get('Cache-Control'),'private, no-store');
    }
    const startResponse=await miniflare.dispatchFetch(origin+'/api/auth/start?next=library%3Fsemester%3D401',{headers:{Authorization:authorization},redirect:'manual'});
    assert.equal(startResponse.status,303);const oauthUrl=new URL(startResponse.headers.get('Location'));
    assert.equal(oauthUrl.hostname,'accounts.google.com');assert.equal(oauthUrl.searchParams.get('code_challenge_method'),'S256');
    oidcExpected={nonce:oauthUrl.searchParams.get('nonce'),challenge:oauthUrl.searchParams.get('code_challenge')};
    const stateCookie=startResponse.headers.getSetCookie().find(line=>line.startsWith('__Host-rxflow_oauth=')).split(';')[0];
    const callbackPath='/api/auth/callback?code=fixture-code&state='+oauthUrl.searchParams.get('state');
    const callback=await miniflare.dispatchFetch(origin+callbackPath,{headers:{Authorization:authorization,Cookie:stateCookie},redirect:'manual'});
    assert.equal(callback.status,303);assert.match(callback.headers.get('Location'),/\/auth-callback\.html\?next=/);
    const sessionLine=callback.headers.getSetCookie().find(line=>line.startsWith('__Host-rxflow_session='));
    assert.match(sessionLine,/Secure; HttpOnly; SameSite=Lax/);
    const sessionCookie=sessionLine.split(';')[0],loginToken=sessionCookie.split('=')[1];
    assert.equal((await miniflare.dispatchFetch(origin+callbackPath,{headers:{Authorization:authorization,Cookie:stateCookie},redirect:'manual'})).status,400);
    const signedIn=await miniflare.dispatchFetch(origin+'/api/auth/session',{headers:{Authorization:authorization,Cookie:sessionCookie}});
    const signedInData=await signedIn.json();assert.equal(signedInData.session.user.id,ids.student);assert.equal(signedInData.session.user.email,'student@example.invalid');assert.ok(signedInData.session.csrf_token);
    console.log('Actual workerd OIDC code, PKCE, signed JWT, immutable mapped user, callback cookie and replay rejection: PASS');
    const rpc=(name,args)=>({operation:'rpc',rpc:name,args});
    const select=(table,columns,filters=[])=>({operation:'select',table,columns,filters});
    const eq=(column,value)=>({column,op:'eq',value});
    assert.equal((await query('student',rpc('is_site_owner',{}))).data,false);
    assert.equal((await query('owner',rpc('is_site_owner',{}))).data,true);
    assert.equal((await query('admin',rpc('is_semester_admin',{p_semester:'401'}))).data,true);
    assert.equal((await query('admin',rpc('is_semester_admin',{p_semester:'402'}))).data,false);
    assert.equal((await query('student',select('profiles','id',[eq('id',ids.other)]))).status,403);
    assert.equal((await query('student',select('profiles','id'),{'X-CSRF-Token':'wrong'})).status,403);
    assert.equal((await query('student',select('profiles','id'),{Origin:'https://attacker.example'})).status,403);
    const insert=(semester)=>({operation:'insert',table:'news_topics',args:{id:`fixture-${semester}`,semester,subject_id:'med401',kind:'lecture',title:'Test only',position:2}});
    assert.equal((await query('admin',insert('401'))).error,null);
    assert.equal((await query('admin',insert('402'))).error.code,'42501');
    assert.equal((await query('student',{operation:'upsert',table:'lecture_progress',args:{user_id:ids.student,lecture_id:'401-example',semester:'401'}})).error,null);
    assert.deepEqual((await query('other',select('lecture_progress','lecture_id'))).data,[]);
    const answer={user_id:ids.student,question_key:'fixture-q',semester:'401',set_key:'fixture',set_name:'Fixture',last_correct:false,wrong_count:1,first_wrong_at:now(),last_answered_at:now(),mastered_at:null};
    const receipts=[randomUUID(),randomUUID()];
    const responses=await Promise.all(receipts.flatMap(miss=>[query('student',rpc('merge_mcq_answer',{answer,miss_ids:[miss]})),query('student',rpc('merge_mcq_answer',{answer,miss_ids:[miss]}))]));
    assert.ok(responses.every(result=>!result.error),JSON.stringify(responses));
    assert.equal((await query('student',select('mcq_answers','wrong_count'))).data[0].wrong_count,2);
    assert.deepEqual((await query('other',select('mcq_answers','wrong_count'))).data,[]);
    assert.equal((await query('student',rpc('push_public_key',{}))).data,null);
    console.log('Actual workerd D1: auth, CSRF, roles, cross-user isolation, parallel MCQ retry and disabled push passed');

    browser=await chromium.launch({channel:'chrome',headless:true});
    const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},httpCredentials:{username:'staging',password,origin}});
    await context.addCookies([{name:'__Host-rxflow_session',value:loginToken,url:origin,secure:true,httpOnly:true,sameSite:'Lax'}]);
    // Fail if any Supabase request escapes the staging adapter. Block only
    // that legacy destination, leave local browser/API traffic intact.
    let legacyRequests=0;await context.route(/supabase\.co|cdn\.jsdelivr\.net\/npm\/@supabase\//,route=>{legacyRequests++;return route.abort();});
    const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin+'/library.html?semester=401&module=med401&view=infographics');
    const start=page.locator('.module-outline[open] .flashcard-start');await start.waitFor({timeout:30000});await start.click();
    assert.equal(await page.locator('.flashcard-progress').innerText(),'Card 1 of 23');
    await page.getByRole('button',{name:'Show answer'}).click();assert.ok(await page.locator('.flashcard-answer').innerText());await page.keyboard.press('Escape');
    await page.goto(origin+'/library.html?semester=401&module=med401&view=progress');
    await page.getByText('Fixture covered topic',{exact:true}).waitFor();
    await page.goto(origin+'/profile.html?semester=401');await page.getByText('Sign out',{exact:true}).waitFor();
    assert.deepEqual(errors,[]);assert.equal(legacyRequests,0);
    console.log('Actual staged RxFlow Library and Profile entry points passed, no Supabase network requests');
    await context.close();
  }finally{await browser?.close();await miniflare.dispose();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
