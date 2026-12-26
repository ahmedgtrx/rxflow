// Operator-only PRIVATE staging smoke. Encrypted synthetic fixture sessions
// and high-entropy staging credential are provided via temporary environment
// variables; never create a browser endpoint that bypasses OAuth.
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const origin='https://rxflow-d1-staging.01030469634ee.workers.dev';
const password=process.env.RXFLOW_STAGE_PASSWORD,rows=JSON.parse(process.env.RXFLOW_STAGE_FIXTURES||'[]');
if(!password||rows.length!==3||rows.some(row=>!['student','other','admin'].includes(row.name)))throw new Error('Authorized synthetic staging fixtures required');
const users=Object.fromEntries(rows.map(row=>[row.name,row]));
const privateAuth='Basic '+Buffer.from('staging:'+password).toString('base64');
const ua={'User-Agent':'Mozilla/5.0'};
async function call(url,options={}){return fetch(origin+url,{...options,headers:{...ua,...options.headers},redirect:'manual',signal:AbortSignal.timeout(20000)});}
async function query(name,body,override={}){const u=users[name];const response=await call('/api/query',{method:'POST',headers:{Authorization:privateAuth,Cookie:`__Host-rxflow_session=${u.token}`,Origin:origin,'X-CSRF-Token':u.csrf,'Content-Type':'application/json',...override},body:JSON.stringify(body)});return {status:response.status,...await response.json()};}
const rpc=(name,args={})=>({operation:'rpc',rpc:name,args});
const select=(table,columns,filters=[])=>({operation:'select',table,columns,filters});
const eq=(column,value)=>({column,op:'eq',value});
async function main(){
  for(const route of ['/','/library.html','/content/401/infographics.js','/api/auth/session','/sw.js','/manifest.webmanifest']){
    const denied=await call(route);assert.equal(denied.status,401,route);assert.match(denied.headers.get('cache-control'),/no-store/);
  }
  const bad=await call('/',{headers:{Authorization:'Basic '+Buffer.from('staging:incorrect').toString('base64')}});assert.equal(bad.status,401);
  const landing=await call('/',{headers:{Authorization:privateAuth}});assert.equal(landing.status,200);assert.match(landing.headers.get('cache-control'),/no-store/);
  const oauth=await call('/api/auth/start',{headers:{Authorization:privateAuth}});assert.equal(oauth.status,503); // No real OAuth client configured
  const unauthenticated=await call('/api/auth/session',{headers:{Authorization:privateAuth}});assert.deepEqual(await unauthenticated.json(),{session:null});
  const release=await call('/release.json',{headers:{Authorization:privateAuth}});assert.ok((await release.json()).version);
  assert.equal((await query('admin',rpc('is_semester_admin',{p_semester:'401'}))).data,true);
  assert.equal((await query('admin',rpc('is_semester_admin',{p_semester:'402'}))).data,false);
  assert.equal((await query('student',select('profiles','id',[eq('id',users.other.id)]))).status,403);
  assert.equal((await query('student',select('profiles','id'),{'X-CSRF-Token':'wrong'})).status,403);
  const insert=(semester)=>({operation:'insert',table:'news_topics',args:{id:`stage-check-${semester}`,semester,subject_id:'med401',kind:'lecture',title:'Synthetic scoped admin check',position:3}});
  assert.equal((await query('admin',insert('401'))).error,null);
  assert.equal((await query('admin',insert('402'))).error.code,'42501');
  assert.equal((await query('student',{operation:'upsert',table:'lecture_progress',args:{user_id:users.student.id,lecture_id:'401-synthetic',semester:'401'}})).error,null);
  assert.deepEqual((await query('other',select('lecture_progress','lecture_id'))).data,[]);
  const answer={user_id:users.student.id,question_key:'stage-synthetic-q',semester:'401',set_key:'fixture',set_name:'Fixture',last_correct:false,wrong_count:1,first_wrong_at:new Date().toISOString(),last_answered_at:new Date().toISOString(),mastered_at:null};
  const receipts=[randomUUID(),randomUUID()];const results=await Promise.all(receipts.flatMap(miss=>[query('student',rpc('merge_mcq_answer',{answer,miss_ids:[miss]})),query('student',rpc('merge_mcq_answer',{answer,miss_ids:[miss]}))]));
  assert.ok(results.every(item=>!item.error));assert.equal((await query('student',select('mcq_answers','wrong_count'))).data[0].wrong_count,2);
  assert.deepEqual((await query('other',select('mcq_answers','wrong_count'))).data,[]);
  assert.equal((await query('student',rpc('push_public_key'))).data,null);
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const ctx=await browser.newContext({viewport:{width:390,height:844},httpCredentials:{username:'staging',password,origin}});
    await ctx.addCookies([{name:'__Host-rxflow_session',value:users.student.token,url:origin,secure:true,httpOnly:true,sameSite:'Lax'}]);
    let legacy=0;await ctx.route(/supabase\.co|cdn\.jsdelivr\.net\/npm\/@supabase\//,route=>{legacy++;return route.abort();});
    const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin+'/library?semester=401&module=med401&view=infographics');const start=page.locator('.module-outline[open] .flashcard-start');await start.waitFor({timeout:30000});await start.click();assert.equal(await page.locator('.flashcard-progress').innerText(),'Card 1 of 23');await page.getByRole('button',{name:'Show answer'}).click();assert.ok(await page.locator('.flashcard-answer').innerText());await page.keyboard.press('Escape');
    await page.goto(origin+'/library?semester=401&module=med401&view=progress');await page.getByText('Synthetic staging topic',{exact:true}).waitFor();
    await page.goto(origin+'/profile?semester=401');await page.getByText('Sign out',{exact:true}).waitFor();assert.deepEqual(errors,[]);assert.equal(legacy,0);
    await ctx.close();
  }finally{await browser.close();}
  console.log('Private staging HTTPS gate, OAuth fail-closed, sessions/CSRF/roles, cross-account reads, atomic MCQ retries, staged browser, disabled push: PASS');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
