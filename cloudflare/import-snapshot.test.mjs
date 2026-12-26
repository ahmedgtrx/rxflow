import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, writeFileSync, readFileSync, unlinkSync, rmdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { convertSnapshot,run,specs } from './import-snapshot.mjs';

const A='00000000-0000-4000-8000-000000000001', B='00000000-0000-4000-8000-000000000002';
const MISS='00000000-0000-4000-8000-000000000003', BATCH='00000000-0000-4000-8000-000000000004', DEV='00000000-0000-4000-8000-000000000005', LEASE='00000000-0000-4000-8000-000000000006';
const ts='2026-12-26T07:30:00.000001Z', t2='2026-12-26T07:30:00.000002Z';
const pushKey='B'+'A'.repeat(86);
function fixture() {
  const tables=Object.fromEntries(Object.keys(specs).map(k=>[k,[]]));
  tables.users=[{id:A,google_sub:'synthetic-a',email:'a@example.invalid',full_name:'Name \u{1f600}',avatar_url:null,created_at:ts},{id:B,google_sub:'synthetic-b',email:'b@example.invalid',full_name:null,avatar_url:null,created_at:ts}];
  tables.profiles=[{id:A,full_name:'Arabic نصّ',avatar_url:null,semester:'401',migrated_at:ts,created_at:ts,updated_at:t2},{id:B,full_name:null,avatar_url:null,semester:null,migrated_at:null,created_at:ts,updated_at:ts}];
  tables.site_admins=[{user_id:A,added_by:'owner',created_at:ts,semesters:null},{user_id:B,added_by:null,created_at:ts,semesters:['402','401']}];
  tables.topic_progress=[{user_id:A,topic_id:'upcoming',semester:'401',completed_at:ts}];
  tables.lecture_progress=[{user_id:B,lecture_id:'historic',semester:'402',completed_at:t2}];
  tables.news_topics=[{id:'upcoming',semester:'401',kind:'lecture',subject_id:null,lecture_id:null,title:"one ‘quote’ and 'apostrophe'\nnext",note:null,sheet_url:null,sheet_label:null,audio_url:null,telegram_url:null,position:0,hidden:false,updated_at:t2,updated_by:null,exam_scope:null,branch:null,telegram_sheet_url:null,status:'upcoming',lecture_date:'2027-01-01',links:[{kind:'youtube',url:'https://www.youtube.com/playlist?list=abc',label:'One'},{kind:'drive',url:'https://drive.google.com/file/d/xyz/view'}]}];
  tables.news_items=[{id:'n',semester:'401',title:'Title',body:null,link_url:null,link_label:null,position:0,hidden:true,updated_at:ts,updated_by:null,subject_ids:[]}];
  tables.news_imports=[{semester:'401',imported_at:ts}];
  tables.mcq_answers=[{user_id:A,question_key:'historical',semester:'401',set_key:'set',set_name:'set',last_correct:true,wrong_count:2,first_wrong_at:ts,last_answered_at:t2,mastered_at:t2}];
  tables.mcq_miss_receipts=[{user_id:A,miss_id:MISS}];
  tables.news_edits=[{entity:'news_topics',entry_id:'upcoming',edited_at:t2,editor:'synthetic-editor'},{entity:'news_topics',entry_id:'upcoming',edited_at:t2,editor:'synthetic-editor'}];
  tables.push_config=[{singleton:true,public_key:pushKey}];
  tables.push_devices=[{id:DEV,owner_id:A,endpoint:'https://fcm.googleapis.com/wp/syntheticEndpoint1234',keys:{auth:'A'.repeat(22),p256dh:pushKey},prefs:{topics:true,subject_news:false,general_news:true},registered:ts}];
  tables.push_batches=[{id:BATCH,semester:'401',category:'topics',subject:'med',created:ts,ready:t2,expanded:true}];
  tables.push_sources=[{entity:'news_topics',source_id:'upcoming',batch:BATCH,added_at:ts},{entity:'news_items',source_id:'expired',batch:null,added_at:ts}];
  tables.push_jobs=[{batch:BATCH,device:DEV,due:t2,attempts:1,lease:LEASE}];
  return {version:1,snapshot_at:t2,owner_user_id:A,diagnostics:{users:2,google_identities:2,mapped_users:2,sub_mismatch:0,unverified_google_email:0,admins:2,unresolved_admins:0,owner_matches:1,admin_email_mismatch:0},tables,archives:{news_topics_links_backup:[{id:'old',semester:null,sheet_url:null,sheet_label:null,audio_url:null,telegram_sheet_url:null,telegram_url:null,snapshot_at:ts}],news_topics_telegram_backup_20261220:[]}};
}

test('offline projection preserves all source fields, historical upcoming ticks, receipt/queue history, precision, order and private audit duplicates',()=>{
  const {db,manifest}=convertSnapshot(fixture());
  try {
    assert.deepEqual(manifest.source,manifest.target);
    assert.equal(manifest.archives.news_topics_links_backup.count,1);
    assert.equal(db.prepare('SELECT completed_at FROM topic_progress').get().completed_at,ts);
    assert.equal(db.prepare('SELECT last_answered_at FROM mcq_answers').get().last_answered_at,t2);
    assert.equal(db.prepare('SELECT merge_batch_id FROM mcq_miss_receipts').get().merge_batch_id,null);
    assert.equal(db.prepare('SELECT seed_token FROM news_imports').get().seed_token,null);
    assert.equal(db.prepare('SELECT count(*) n FROM news_edits').get().n,2);
    assert.deepEqual(JSON.parse(db.prepare('SELECT semesters FROM site_admins WHERE user_id=?').get(B).semesters),['402','401']);
    assert.deepEqual(JSON.parse(db.prepare('SELECT subject_ids FROM news_items').get().subject_ids),[]);
    assert.equal(db.prepare('SELECT count(*) n FROM push_sources WHERE batch IS NULL').get().n,1);
    assert.equal(db.prepare('SELECT lease FROM push_jobs').get().lease,LEASE);
    assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name LIKE '%backup%'").get().n,0);
  } finally { db.close(); }
});

test('reject malformed date/timestamps, unknown fields, wrong bool/int types, invalid admin scope and identities',()=>{
  const checks=[
    [s=>s.tables.mcq_answers[0].last_answered_at='2026-02-30T07:30:00.000001Z',/last_answered_at/],
    [s=>s.tables.mcq_answers[0].last_answered_at='2026-12-26T07:30:00.000Z',/last_answered_at/],
    [s=>s.tables.mcq_answers[0].wrong_count=-2,/wrong_count/],
    [s=>s.tables.mcq_answers[0].wrong_count=2147483648,/wrong_count/],
    [s=>s.tables.news_topics[0].hidden=1,/hidden/],
    [s=>s.tables.news_topics[0].lecture_date='2027-13-01',/lecture_date/],
    [s=>s.tables.users[0].refresh_token='sensitive',/unexpected or missing field/],
    [s=>s.tables.site_admins[1].semesters=['999'],/semesters/],
    [s=>s.tables.site_admins[0].semesters=['401'],/owner identity/],
    [s=>s.tables.users[1].google_sub=s.tables.users[0].google_sub,/duplicate Google subject/],
    [s=>s.tables.users[1].id=A,/duplicate primary key/],
    [s=>s.tables.users[1].id='ABCDEF00-0000-4000-8000-000000000001',/\.id/],
    [s=>s.diagnostics.unverified_google_email=1,/not uniquely verified/],
    [s=>s.diagnostics.admin_email_mismatch=1,/not uniquely verified/],
    [s=>s.tables.topic_progress[0].user_id=MISS,/constraint\/FK failed/],
    [s=>s.tables.push_jobs[0].batch=MISS,/constraint\/FK failed/],
    [s=>s.tables.news_topics[0].links=[{kind:'drive',url:'https://drive.google.com.evil.invalid/'}],/constraint\/FK failed/],
    [s=>s.tables.news_topics[0].links=[{kind:'drive',url:'https://drive.google.com/file',unexpected:9007199254740993}],/\.links/],
    [s=>s.tables.news_topics[0].updated_by='must-not-export-public-attribution',/updated_by/]
  ];
  for(const [mutate,error] of checks) { const s=fixture(); mutate(s); assert.throws(()=>convertSnapshot(s),error); }
});

test('explicit new private paths only, on-disk database and digest manifest, no overwrite even on errors',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'rxflow-synthetic-import-'));
  const input=join(dir,'input.json'), output=join(dir,'output.sqlite'), m=join(dir,'manifest.json'), invalid=join(dir,'invalid.json'), out2=join(dir,'absent.sqlite'), m2=join(dir,'absent.json');
  try {
    writeFileSync(input,JSON.stringify(fixture()),{mode:0o600});
    assert.deepEqual(await run(input,output,m),{tables:20,archives:2});
    const manifest=JSON.parse(readFileSync(m,'utf8')); assert.deepEqual(manifest.source,manifest.target);
    assert.ok(!readFileSync(m,'utf8').includes('a@example.invalid'));
    const db=new DatabaseSync(output,{readOnly:true}); try {assert.equal(db.prepare('SELECT count(*) n FROM users').get().n,2);} finally {db.close();}
    await assert.rejects(run(input,output,m),/refusing overwrite/);
    const bad=fixture();bad.tables.users[1].google_sub=bad.tables.users[0].google_sub;writeFileSync(invalid,JSON.stringify(bad),{mode:0o600});
    await assert.rejects(run(invalid,out2,m2),/duplicate Google subject/); assert.ok(!existsSync(out2)&&!existsSync(m2));
    await assert.rejects(run(input,'relative.sqlite',m2),/explicit absolute/);
  } finally {for(const f of [input,output,m,invalid,out2,m2]) if(existsSync(f)) unlinkSync(f); rmdirSync(dir);}
});
