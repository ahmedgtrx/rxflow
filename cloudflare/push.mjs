import {payload} from '../supabase/functions/send-push/delivery.mjs';

const endpoints=/^https:\/\/(?:fcm\.googleapis\.com\/(?:fcm\/send|wp)\/|web\.push\.apple\.com\/|updates\.push\.services\.mozilla\.com\/wpush\/v[12]\/)[A-Za-z0-9_:-]{16,}$/;
const publicPattern=/^B[A-Za-z0-9_-]{86}$/;
const categories=['topics','subject_news','general_news'];
const defaults=Object.fromEntries(categories.map(k=>[k,true]));
const stamp=ms=>new Date(ms).toISOString().replace('Z','000Z');
const stmt=(db,sql,...params)=>db.prepare(sql).bind(...params);
const ok=data=>({data,error:null});
const fail=(message,code='22023',status=400)=>{throw Object.assign(new Error(message),{code,status})};
const endpointValid=s=>typeof s==='string'&&s.length<=2048&&endpoints.test(s);
const parse=x=>typeof x==='string'?JSON.parse(x):x;
const keyShape=k=>k&&typeof k==='object'&&!Array.isArray(k)&&Object.keys(k).length===2&&typeof k.auth==='string'&&/^[A-Za-z0-9_-]{22}$/.test(k.auth)&&typeof k.p256dh==='string'&&publicPattern.test(k.p256dh);
const prefsShape=p=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).every(k=>categories.includes(k)&&typeof p[k]==='boolean');
const deliveryConfigured=env=>env?.ENABLE_PUSH_DELIVERY==='true'&&publicPattern.test(env.VAPID_PUBLIC_KEY??'')&&/^[A-Za-z0-9_-]{43}$/.test(env.VAPID_PRIVATE_KEY??'')&&/^mailto:[^\s@]+@[^\s@]+$/.test(env.VAPID_SUBJECT??'');
const enrollmentConfigured=env=>deliveryConfigured(env)|| (env?.ENABLE_PUSH_ENROLLMENT==='true'&&deliveryConfigured({...env,ENABLE_PUSH_DELIVERY:'true'}));
const configured=async db=>(await db.prepare('SELECT public_key FROM push_config WHERE singleton=1').first())?.public_key;
const badgeSQL=`SELECT count(*) AS count FROM (
 SELECT i.id FROM news_items i JOIN push_sources s ON s.entity='news_items' AND s.source_id=i.id
 WHERE i.semester=? AND i.hidden=0 AND s.added_at>=? AND json_extract(?,CASE WHEN coalesce(json_extract(i.subject_ids,'$[0]'),'')='' THEN '$.general_news' ELSE '$.subject_news' END)=1
 AND NOT EXISTS(SELECT 1 FROM news_progress p WHERE p.user_id=? AND p.news_id=i.id AND p.semester=i.semester)
 UNION ALL SELECT t.id FROM news_topics t JOIN push_sources s ON s.entity='news_topics' AND s.source_id=t.id
 WHERE t.semester=? AND t.hidden=0 AND s.added_at>=? AND json_extract(?,'$.topics')=1
 AND NOT EXISTS(SELECT 1 FROM topic_progress p WHERE p.user_id=? AND p.topic_id=t.id AND p.semester=t.semester))`;
async function badge(db,d,semester){if(!semester)return 0;return Number((await stmt(db,badgeSQL,semester,d.registered,d.prefs,d.owner_id,semester,d.registered,d.prefs,d.owner_id).first()).count);}
export async function handlePush({db,user,operation,rpc,args={},env}) {
 if(operation!=='rpc'||!['push_public_key','save_push_subscription','get_push_preferences','remove_push_subscription','get_push_badge','confirm_migrated_push_subscription'].includes(rpc))return null;
 if(!user?.id)fail('Sign in required','42501',403);
 if(rpc==='push_public_key')return ok(enrollmentConfigured(env)&&await configured(db)===env.VAPID_PUBLIC_KEY?env.VAPID_PUBLIC_KEY:null);
 const migration=env.PUSH_MIGRATION_REQUIRED==='true';
 if(rpc==='confirm_migrated_push_subscription'){
  if(!migration||!enrollmentConfigured(env)||await configured(db)!==env.VAPID_PUBLIC_KEY)return ok(false);
  const sub=args.p_subscription;if(!endpointValid(sub?.endpoint)||!keyShape(sub?.keys))fail('Invalid subscription');
  const row=await stmt(db,`UPDATE push_devices SET migration_confirmed=1 WHERE owner_id=? AND endpoint=? AND json_extract(keys,'$.auth')=? AND json_extract(keys,'$.p256dh')=? RETURNING id`,user.id,sub.endpoint,sub.keys.auth,sub.keys.p256dh).first();
  return ok(!!row);
 }
 if(rpc==='save_push_subscription'){
  const sub=args.p_subscription,p=args.p_preferences??{};
  if(!endpointValid(sub?.endpoint)||!keyShape(sub?.keys)||!prefsShape(p))fail('Invalid subscription or preferences');
  if(!enrollmentConfigured(env)||await configured(db)!==env.VAPID_PUBLIC_KEY)fail('Push unavailable');
  const keys=JSON.stringify({auth:sub.keys.auth,p256dh:sub.keys.p256dh}),prefs=JSON.stringify({...defaults,...p});
  // One SQL statement serializes device-cap and endpoint ownership checks across concurrent requests.
  const row=await stmt(db,`INSERT INTO push_devices(id,owner_id,endpoint,keys,prefs,registered${migration?',migration_confirmed':''})
 SELECT ?,?,?,?,?,?${migration?',1':''} WHERE EXISTS(SELECT 1 FROM push_devices WHERE owner_id=? AND endpoint=? AND json_extract(keys,'$.auth')=? AND json_extract(keys,'$.p256dh')=?) OR (SELECT count(*) FROM push_devices WHERE owner_id=?)<20
 ON CONFLICT(endpoint) DO UPDATE SET prefs=excluded.prefs${migration?',migration_confirmed=1':''} WHERE push_devices.owner_id=excluded.owner_id
 AND json_extract(push_devices.keys,'$.auth')=json_extract(excluded.keys,'$.auth')
 AND json_extract(push_devices.keys,'$.p256dh')=json_extract(excluded.keys,'$.p256dh') RETURNING id`,crypto.randomUUID(),user.id,sub.endpoint,keys,prefs,stamp(Date.now()),user.id,sub.endpoint,sub.keys.auth,sub.keys.p256dh,user.id).first();
  if(!row)fail('Device limit reached or renew browser subscription','PT409',409);
  return ok(null);
 }
 if(!endpointValid(args.p_endpoint))fail('Invalid subscription');
 if(rpc==='remove_push_subscription'){await stmt(db,'DELETE FROM push_devices WHERE owner_id=? AND endpoint=?',user.id,args.p_endpoint).run();return ok(null);}
 const row=await stmt(db,'SELECT d.*,p.semester FROM push_devices d LEFT JOIN profiles p ON p.id=d.owner_id WHERE d.owner_id=? AND d.endpoint=?'+(migration?' AND d.migration_confirmed=1':''),user.id,args.p_endpoint).first();
 return ok(row?(rpc==='get_push_preferences'?parse(row.prefs):await badge(db,row,row.semester)):null);
}

// Called before a direct authenticated content mutation, in the same D1 batch.
// The caller's trusted SQL authorization guard and absent-row condition are
// evaluated inside the transaction. Seed/import and update paths never call this.
export function enqueuePushStatements(db,table,row,now=Date.now(),guard={sql:'1',params:[]}) {
 if(!['news_topics','news_items'].includes(table)||row.hidden)return [];
 const subject=table==='news_topics'?row.subject_id??'':parse(row.subject_ids??'[]')?.[0]??'';
 const category=table==='news_topics'?'topics':subject?'subject_news':'general_news', group=category==='topics';
 const at=stamp(now), ready=stamp(now+(group?45000:0)), id=crypto.randomUUID();
 const eligible=`EXISTS(SELECT 1 FROM push_config WHERE singleton=1) AND (${guard.sql}) AND NOT EXISTS(SELECT 1 FROM ${table} WHERE id=?) AND NOT EXISTS(SELECT 1 FROM push_sources WHERE entity=? AND source_id=?)`;
 const elig=[...guard.params,row.id,table,row.id];
 const active='semester=? AND category=? AND subject=? AND expanded=0 AND ready>?';
 const a=[row.semester,category,subject,at];
 const statements=[stmt(db,`INSERT INTO push_batches(id,semester,category,subject,created,ready) SELECT ?,?,?,?,?,? WHERE ${eligible}${group?' AND NOT EXISTS(SELECT 1 FROM push_batches WHERE '+active+')':''}`,id,row.semester,category,subject,at,ready,...elig,...(group?a:[]))];
 if(group)statements.push(stmt(db,`UPDATE push_batches SET ready=min(?,strftime('%Y-%m-%dT%H:%M:%f',created,'+180 seconds')||'000Z') WHERE id=(SELECT id FROM push_batches WHERE ${active} ORDER BY created DESC,id DESC LIMIT 1) AND ${eligible}`,ready,...a,...elig));
 statements.push(stmt(db,`INSERT INTO push_sources(entity,source_id,batch,added_at) SELECT ?,?,b.id,? FROM push_batches b WHERE b.id=${group?'(SELECT id FROM push_batches WHERE '+active+' ORDER BY created DESC,id DESC LIMIT 1)':'?'} AND ${eligible}`,table,row.id,at,...(group?a:[id]),...elig));
 return statements;
}

const enc=new TextEncoder();
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=str=>Uint8Array.from(atob(str.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const cat=(...parts)=>{const a=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let off=0;for(const p of parts){a.set(p,off);off+=p.length;}return a;};
async function hkdf(ikm,salt,info,n){const key=await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']);return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},key,n*8));}

// RFC8291 aes128gcm and RFC8292 VAPID; credentials never leave the Worker
// except for the signed, encrypted request to an allowlisted push origin.
export async function makeSigner(env){
 if(env.ENABLE_PUSH_DELIVERY!=='true'||!publicPattern.test(env.VAPID_PUBLIC_KEY??'')||!(/^[A-Za-z0-9_-]{43}$/.test(env.VAPID_PRIVATE_KEY??''))||!/^mailto:[^\s@]+@[^\s@]+$/.test(env.VAPID_SUBJECT??''))throw new Error('Push configuration incomplete');
 const pub=unb64(env.VAPID_PUBLIC_KEY),jwk={kty:'EC',crv:'P-256',x:b64(pub.slice(1,33)),y:b64(pub.slice(33)),d:env.VAPID_PRIVATE_KEY,ext:true};
 const signing=await crypto.subtle.importKey('jwk',jwk,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 // Explicitly verify key-pair correspondence, since import alone may not check it.
 const verifying=await crypto.subtle.importKey('raw',pub,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
 const proof=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},signing,enc.encode('rxflow-vapid-check'));
 if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},verifying,proof,enc.encode('rxflow-vapid-check')))throw new Error('VAPID key mismatch');
 return async (sub,message)=>{
  if(!endpointValid(sub.endpoint)||!keyShape(sub.keys))throw new Error('Invalid subscription');
  const ua=unb64(sub.keys.p256dh),auth=unb64(sub.keys.auth),clear=cat(enc.encode(message),Uint8Array.of(2));
  if(clear.length>3993)throw new Error('Push payload too large');
  const ephemeral=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const as=new Uint8Array(await crypto.subtle.exportKey('raw',ephemeral.publicKey));
  const uaKey=await crypto.subtle.importKey('raw',ua,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const secret=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:uaKey},ephemeral.privateKey,256));
  const ikm=await hkdf(secret,auth,cat(enc.encode('WebPush: info\0'),ua,as),32);
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const cek=await hkdf(ikm,salt,enc.encode('Content-Encoding: aes128gcm\0'),16);
  const nonce=await hkdf(ikm,salt,enc.encode('Content-Encoding: nonce\0'),12);
  const aes=await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']);
  const cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},aes,clear));
  const header=cat(salt,Uint8Array.of(0,0,16,0,65),as);
  const jwt=b64(enc.encode(JSON.stringify({typ:'JWT',alg:'ES256'})))+'.'+b64(enc.encode(JSON.stringify({aud:new URL(sub.endpoint).origin,exp:Math.floor(Date.now()/1000)+3600,sub:env.VAPID_SUBJECT})));
  const signature=new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},signing,enc.encode(jwt)));
  return {body:cat(header,cipher),headers:{Authorization:'vapid t='+jwt+'.'+b64(signature)+', k='+env.VAPID_PUBLIC_KEY,'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream',TTL:'3600'}};
 };
}

async function claim(db,now,migration){
 const at=stamp(now), lease=crypto.randomUUID();
 const groups='SELECT id FROM push_batches WHERE expanded=0 AND ready<=? ORDER BY ready,id LIMIT 20';
 const results=await db.batch([
  stmt(db,'DELETE FROM push_batches WHERE created<?',stamp(now-86400000)),
  stmt(db,`INSERT INTO push_jobs(batch,device,due) SELECT b.id,d.id,? FROM push_batches b JOIN profiles p ON p.semester=b.semester JOIN push_devices d ON d.owner_id=p.id WHERE b.id IN (${groups}) AND d.registered<=b.created ${migration?'AND d.migration_confirmed=1':''} AND json_extract(d.prefs,'$.'||b.category)=1 ON CONFLICT(batch,device) DO NOTHING`,at,at),
  stmt(db,`UPDATE push_batches SET expanded=1 WHERE id IN (${groups})`,at),
  stmt(db,`UPDATE push_jobs SET lease=?,attempts=attempts+1,due=? WHERE rowid IN (SELECT rowid FROM push_jobs WHERE due<=? AND attempts<5 ${migration?'AND EXISTS(SELECT 1 FROM push_devices d WHERE d.id=push_jobs.device AND d.migration_confirmed=1)':''} ORDER BY due,batch,device LIMIT 10) RETURNING batch,device,lease,attempts`,lease,stamp(now+120000),at)
 ]);
 return results[3].results??[];
}
async function revalidate(db,job,migration){
 const d=await stmt(db,`SELECT d.*,p.semester AS current_semester,b.semester,b.category,b.subject,b.created
 FROM push_jobs j JOIN push_devices d ON d.id=j.device JOIN push_batches b ON b.id=j.batch LEFT JOIN profiles p ON p.id=d.owner_id
 WHERE j.batch=? AND j.device=? AND j.lease=?`,job.batch,job.device,job.lease).first();
 if(!d||(migration&&d.migration_confirmed!==1)||d.current_semester!==d.semester||d.registered>d.created||parse(d.prefs)[d.category]!==true)return null;
 const {results}=await stmt(db,`SELECT s.source_id,substr(coalesce(t.title,i.title),1,160) title,t.status
 FROM push_sources s LEFT JOIN news_topics t ON s.entity='news_topics' AND t.id=s.source_id AND t.hidden=0 AND t.semester=? AND coalesce(t.subject_id,'')=?
 LEFT JOIN news_items i ON s.entity='news_items' AND i.id=s.source_id AND i.hidden=0 AND i.semester=? AND coalesce(json_extract(i.subject_ids,'$[0]'),'')=?
 WHERE s.batch=? AND (t.id IS NOT NULL OR i.id IS NOT NULL) ORDER BY s.added_at,s.source_id`,d.semester,d.subject,d.semester,d.subject,job.batch).all();
 if(!results.length)return null;
 return {...job,semester:d.semester,category:d.category,subject:d.subject,subscription:{endpoint:d.endpoint,keys:parse(d.keys)},count:results.length,title:results.map(x=>x.title).sort()[0],upcoming:results.filter(x=>x.status==='upcoming').length,ids:results.map(x=>x.source_id),badge:await badge(db,d,d.current_semester)};
}
async function finish(db,j,outcome,now){
 if(outcome==='expired'){
  await db.batch([stmt(db,'DELETE FROM push_devices WHERE id=? AND EXISTS(SELECT 1 FROM push_jobs WHERE batch=? AND device=? AND lease=?)',j.device,j.batch,j.device,j.lease)]);
 }else if(outcome==='retry'&&j.attempts<5)await stmt(db,'UPDATE push_jobs SET lease=NULL,due=? WHERE batch=? AND device=? AND lease=?',stamp(now+60000*3**(j.attempts-1)),j.batch,j.device,j.lease).run();
 else await stmt(db,'DELETE FROM push_jobs WHERE batch=? AND device=? AND lease=?',j.batch,j.device,j.lease).run();
}
export async function runPush(env,_ctx,{send=fetch,clock=Date.now,signerFactory=makeSigner}={}){
 if(env.ENABLE_PUSH_DELIVERY!=='true')return {disabled:true};
 const db=env.DB;
 if(!db||!publicPattern.test(env.VAPID_PUBLIC_KEY??'')||await configured(db)!==env.VAPID_PUBLIC_KEY)throw new Error('Push configuration mismatch');
 const sign=await signerFactory(env); // fail closed before claiming jobs
 const totals={},deadline=clock()+35000;
 for(let i=0;i<20&&clock()<deadline;i++){
  const jobs=await claim(db,clock(),env.PUSH_MIGRATION_REQUIRED==='true');if(!jobs.length)break;
  await Promise.all(jobs.map(async j=>{
   let outcome='skipped';const job=await revalidate(db,j,env.PUSH_MIGRATION_REQUIRED==='true');
   if(job){
    if(!endpointValid(job.subscription.endpoint)||!keyShape(job.subscription.keys))outcome='invalid';
    else {
     let req;try{req=await sign(job.subscription,JSON.stringify(payload(job)));}catch{outcome='invalid';}
     if(req){try{const r=await send(job.subscription.endpoint,{method:'POST',headers:req.headers,body:req.body,redirect:'manual',signal:AbortSignal.timeout(8000)});await r.body?.cancel().catch(()=>{});outcome=r.ok?'sent':[404,410].includes(r.status)?'expired':[401,403,408,429].includes(r.status)||r.status>=500?'retry':'invalid';}catch{outcome='retry';}}
    }
   }
   await finish(db,j,outcome,clock());totals[outcome]=(totals[outcome]??0)+1;
  }));
 }
 return totals;
}
