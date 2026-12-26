import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {handlePush,enqueuePushStatements,runPush,makeSigner} from './push.mjs';
const pub='B'+'A'.repeat(86), start=Date.parse('2026-01-01T00:00:00Z'), iso=n=>new Date(n).toISOString().replace('Z','000Z');
function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec(readFileSync(new URL('./migrations/0001_rxflow.sql',import.meta.url),'utf8'));
 class S{constructor(query,params=[]){this.query=query;this.params=params;}bind(...p){return new S(this.query,p)}first(){return sql.prepare(this.query).get(...this.params)??null}all(){return {results:sql.prepare(this.query).all(...this.params)}}run(){return {meta:{changes:sql.prepare(this.query).run(...this.params).changes}}}}
 const db={prepare:q=>new S(q),batch:async ss=>{sql.exec('BEGIN');try{const out=ss.map(s=>{if(/RETURNING/i.test(s.query))return s.all();return s.run()});sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};
 for(const [id,sem] of [['u','402'],['v','401']]){sql.prepare('INSERT INTO users(id,google_sub,email) VALUES (?,?,?)').run(id,id,id+'@example.invalid');sql.prepare('INSERT INTO profiles(id,semester) VALUES (?,?)').run(id,sem)}
 sql.prepare('INSERT INTO push_config(public_key) VALUES (?)').run(pub);
 const env={DB:db,ENABLE_PUSH_DELIVERY:'true',VAPID_PUBLIC_KEY:pub,VAPID_PRIVATE_KEY:'A'.repeat(43),VAPID_SUBJECT:'mailto:fake@example.invalid'};
 const rpc=(name,args={},id='u',e=env)=>handlePush({db,user:{id},operation:'rpc',rpc:name,args,env:e});
 const ep=n=>'https://fcm.googleapis.com/fcm/send/'+String(n).padStart(20,'x'), keys={auth:'A'.repeat(22),p256dh:pub};
 const save=(n,id='u',pref={})=>rpc('save_push_subscription',{p_subscription:{endpoint:ep(n),keys},p_preferences:pref},id);
 const add=async(id,stamp,guard={sql:'1',params:[]})=>{const row={id,semester:'402',subject_id:'neuro',hidden:0};await db.batch([...enqueuePushStatements(db,'news_topics',row,stamp,guard),db.prepare('INSERT INTO news_topics(id,semester,subject_id,title) SELECT ?,?,?,? WHERE '+guard.sql+' ON CONFLICT(id) DO NOTHING').bind(id,'402','neuro',id,...guard.params)]);};
 return {sql,db,env,rpc,ep,keys,save,add};
}
test('authenticated endpoints, cap and account ownership',async()=>{
 const f=fixture();assert.equal((await f.rpc('push_public_key')).data,pub);
 for(let i=0;i<20;i++)await f.save(i);
 assert.equal((await f.rpc('push_public_key',{},'u',{...f.env,VAPID_PRIVATE_KEY:''})).data,null);
 await assert.rejects(()=>f.save(20),/Device limit/);await f.save(0,'u',{topics:false});
 await assert.rejects(()=>f.save(0,'v'),/renew/);
 assert.equal((await f.rpc('get_push_preferences',{p_endpoint:f.ep(0)},'v')).data,null);
 await f.rpc('remove_push_subscription',{p_endpoint:f.ep(0)},'v');
 assert.equal(f.sql.prepare('SELECT count(*) AS c FROM push_devices').get().c,20);
 await assert.rejects(()=>f.rpc('save_push_subscription',{p_subscription:{endpoint:'https://localhost/test',keys:f.keys},p_preferences:{}}),/Invalid/);
 await f.rpc('remove_push_subscription',{p_endpoint:f.ep(0)},'u');await f.save(20);
});
test('batch dedup/quiet window, no unauthorized insert and badges', async()=>{
 const f=fixture();await f.save(1);f.sql.prepare('UPDATE push_devices SET registered=?').run(iso(start-1000));
 await f.add('a',start);await f.add('b',start+30000);await f.add('a',start+32000);
 await f.add('no',start+33000,{sql:'0',params:[]});
 const b=f.sql.prepare('SELECT * FROM push_batches').all();assert.equal(b.length,1);assert.equal(b[0].ready,iso(start+75000));
 assert.equal(f.sql.prepare('SELECT count(*) AS c FROM push_sources').get().c,2);
 assert.equal((await f.rpc('get_push_badge',{p_endpoint:f.ep(1)})).data,2);
 f.sql.prepare('INSERT INTO topic_progress(user_id,topic_id,semester) VALUES (?,?,?)').run('u','a','402');
 assert.equal((await f.rpc('get_push_badge',{p_endpoint:f.ep(1)})).data,1);
});
test('scheduler skips disabled/unconfigured, delivers once, retries and revalidates',async()=>{
 const f=fixture();await f.save(1);f.sql.prepare('UPDATE push_devices SET registered=?').run(iso(start-1000));await f.add('a',start);
 const sign=async()=>({body:new Uint8Array([1]),headers:{}}), sent=[];
 const opt={clock:()=>start+60000,signerFactory:async()=>sign,send:async(url,req)=>{sent.push({url,req});return new Response(null,{status:200})}};
 assert.deepEqual(await runPush({...f.env,ENABLE_PUSH_DELIVERY:'false'},null,opt),{disabled:true});
 await assert.rejects(()=>runPush({...f.env,VAPID_PUBLIC_KEY:'wrong'},null,opt),/configuration mismatch/);
 assert.deepEqual(await runPush(f.env,null,opt),{sent:1});assert.deepEqual(await runPush(f.env,null,opt),{});assert.equal(sent.length,1);assert.equal(sent[0].req.redirect,'manual');
 await f.add('b',start+60000);let retried=0;
 await runPush(f.env,null,{...opt,clock:()=>start+120000,send:async()=>{retried++;return new Response(null,{status:503})}});
 assert.equal(retried,1);const job=f.sql.prepare('SELECT * FROM push_jobs').get();assert.equal(job.attempts,1);assert.equal(job.due,iso(start+180000));
 f.sql.prepare('UPDATE profiles SET semester=? WHERE id=?').run('401','u');
 assert.deepEqual(await runPush(f.env,null,{...opt,clock:()=>start+180001}),{skipped:1});assert.equal(sent.length,1);
});
test('RFC8291 encrypted payload round trip with generated synthetic keys',async()=>{
 const keypair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
 const pubBytes=new Uint8Array(await crypto.subtle.exportKey('raw',keypair.publicKey)),jwk=await crypto.subtle.exportKey('jwk',keypair.privateKey);
 const user=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
 const ua=new Uint8Array(await crypto.subtle.exportKey('raw',user.publicKey)), auth=crypto.getRandomValues(new Uint8Array(16));
 const b64=b=>Buffer.from(b).toString('base64url'),enc=new TextEncoder(),cat=(...a)=>Buffer.concat(a.map(x=>Buffer.from(x)));
 const env={ENABLE_PUSH_DELIVERY:'true',VAPID_PUBLIC_KEY:b64(pubBytes),VAPID_PRIVATE_KEY:jwk.d,VAPID_SUBJECT:'mailto:fake@example.invalid'};
 const signer=await makeSigner(env);const out=await signer({endpoint:'https://fcm.googleapis.com/fcm/send/xxxxxxxxxxxxxxxxxx',keys:{auth:b64(auth),p256dh:b64(ua)}},'hello');
 const salt=out.body.slice(0,16),as=out.body.slice(21,86),cipher=out.body.slice(86);
 const asKey=await crypto.subtle.importKey('raw',as,{name:'ECDH',namedCurve:'P-256'},false,[]);
 const secret=await crypto.subtle.deriveBits({name:'ECDH',public:asKey},user.privateKey,256);
 async function hkdf(ikm,salt,info,len){const k=await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']);return crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},k,len*8);}
 const ikm=await hkdf(secret,auth,cat(enc.encode('WebPush: info\0'),ua,as),32);
 const cek=await hkdf(ikm,salt,enc.encode('Content-Encoding: aes128gcm\0'),16),nonce=await hkdf(ikm,salt,enc.encode('Content-Encoding: nonce\0'),12);
 const aes=await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['decrypt']);
 assert.equal(Buffer.from(await crypto.subtle.decrypt({name:'AES-GCM',iv:nonce},aes,cipher)).toString('hex'),'68656c6c6f02');
 const token=out.headers.Authorization.match(/t=([^,]+)/)[1];const [head,body,sig]=token.split('.');
 assert.equal(JSON.parse(Buffer.from(body,'base64url')).aud,'https://fcm.googleapis.com');
 assert.equal(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},keypair.publicKey,Buffer.from(sig,'base64url'),enc.encode(head+'.'+body)),true);
 await assert.rejects(()=>makeSigner({...env,VAPID_PRIVATE_KEY:''}),/incomplete/);
});

test('migration enrollment without delivery; imported devices require exact owner and keys',async()=>{
 const f=fixture();await f.save(1,'u',{topics:false});f.sql.exec(readFileSync(new URL('./migrations/0003_push_migration.sql',import.meta.url),'utf8'));
 const env={...f.env,PUSH_MIGRATION_REQUIRED:'true',ENABLE_PUSH_DELIVERY:'false',ENABLE_PUSH_ENROLLMENT:'true'};
 const sub={endpoint:f.ep(1),keys:f.keys}, args={p_subscription:sub};
 assert.equal((await f.rpc('push_public_key',{},'u',env)).data,pub);
 assert.equal((await f.rpc('get_push_preferences',{p_endpoint:f.ep(1)},'u',env)).data,null);
 assert.equal((await f.rpc('confirm_migrated_push_subscription',args,'v',env)).data,false);
 assert.equal((await f.rpc('confirm_migrated_push_subscription',{p_subscription:{...sub,keys:{...sub.keys,auth:'B'.repeat(22)}}},'u',env)).data,false);
 assert.equal((await f.rpc('confirm_migrated_push_subscription',args,'u',env)).data,true);
 assert.equal((await f.rpc('get_push_preferences',{p_endpoint:f.ep(1)},'u',env)).data.topics,false);
 assert.deepEqual(await runPush(env,null),{disabled:true});
 await f.rpc('save_push_subscription',{p_subscription:{endpoint:f.ep(2),keys:f.keys},p_preferences:{}},'u',env);
 assert.equal(f.sql.prepare('SELECT count(*) AS c FROM push_devices WHERE migration_confirmed=1').get().c,2);
});
test('migration scheduler never sends to an unconfirmed imported device or preexisting job',async()=>{
 const f=fixture();await f.save(1);await f.save(2);f.sql.prepare('UPDATE push_devices SET registered=?').run(iso(start-1000));f.sql.exec(readFileSync(new URL('./migrations/0003_push_migration.sql',import.meta.url),'utf8'));
 const env={...f.env,PUSH_MIGRATION_REQUIRED:'true'};await f.rpc('confirm_migrated_push_subscription',{p_subscription:{endpoint:f.ep(2),keys:f.keys}},'u',env);
 await f.add('a',start);
 const batch=f.sql.prepare('SELECT id FROM push_batches').get().id,device=f.sql.prepare('SELECT id FROM push_devices WHERE endpoint=?').get(f.ep(1)).id;
 f.sql.prepare('INSERT INTO push_jobs(batch,device,due) VALUES (?,?,?)').run(batch,device,iso(start));
 const sent=[];const opt={clock:()=>start+60000,signerFactory:async()=>async()=>({body:new Uint8Array([1]),headers:{}}),send:async url=>{sent.push(url);return new Response(null,{status:200})}};
 assert.deepEqual(await runPush(env,null,opt),{sent:1});assert.deepEqual(sent,[f.ep(2)]);
});
