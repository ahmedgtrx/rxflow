import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {specs} from './import-snapshot.mjs';

function db(){const db=new DatabaseSync(':memory:');for(const file of ['0001_rxflow.sql','0002_mutation_journal.sql'])db.exec(readFileSync(new URL('./migrations/'+file,import.meta.url),'utf8'));return db;}
function user(d){d.exec("INSERT INTO users(id,google_sub,email) VALUES('fixture-id','fixture-sub','fixture@example.invalid');INSERT INTO profiles(id,semester) VALUES('fixture-id','401');");}
function events(d,entity){return d.prepare('SELECT * FROM migration_journal WHERE entity=? ORDER BY seq').all(entity);}
test('journal covers exactly all source tables, with three transaction-coupled triggers each',()=>{
  const d=db();try{const triggers=d.prepare("SELECT tbl_name, count(*) n FROM sqlite_master WHERE type='trigger' AND name LIKE 'migration_journal_%' GROUP BY tbl_name ORDER BY tbl_name").all();assert.deepEqual(triggers.map(t=>t.tbl_name),Object.keys(specs).sort());assert.ok(triggers.every(t=>t.n===3));assert.deepEqual(d.prepare('PRAGMA foreign_key_check').all(),[]);}finally{d.close();}
});
test('journal stores exact before/after keys and projections, ignores no-op and internal receipt/seed markers',()=>{
  const d=db();try{user(d);d.exec("INSERT INTO lecture_progress(user_id,lecture_id,semester) VALUES('fixture-id','lecture','401'); UPDATE lecture_progress SET semester='401' WHERE user_id='fixture-id'; DELETE FROM lecture_progress WHERE user_id='fixture-id'; INSERT INTO mcq_miss_receipts(user_id,miss_id,merge_batch_id) VALUES('fixture-id','receipt','batch');UPDATE mcq_miss_receipts SET merge_batch_id=NULL; INSERT INTO news_imports(semester,seed_token) VALUES('401','seed');UPDATE news_imports SET seed_token=NULL;");
  const changes=events(d,'lecture_progress');assert.deepEqual(changes.map(x=>x.operation),['insert','delete']);assert.equal(changes[0].before_json,null);assert.deepEqual(JSON.parse(changes[0].new_key),['fixture-id','lecture']);assert.equal(JSON.parse(changes[0].after_json).semester,'401');assert.equal(changes[1].before_json,changes[0].after_json);assert.equal(changes[1].after_json,null);
  const receipts=events(d,'mcq_miss_receipts');assert.equal(receipts.length,1);assert.deepEqual(JSON.parse(receipts[0].after_json),{user_id:'fixture-id',miss_id:'receipt'});
  const seeds=events(d,'news_imports');assert.equal(seeds.length,1);assert.equal(Object.hasOwn(JSON.parse(seeds[0].after_json),'seed_token'),false);
  d.exec("UPDATE profiles SET semester='402' WHERE id='fixture-id'");const profile=events(d,'profiles').at(-1);assert.equal(profile.operation,'update');assert.equal(JSON.parse(profile.before_json).semester,'401');assert.equal(JSON.parse(profile.after_json).semester,'402');
  }finally{d.close();}
});
test('journal insert and business write roll back together, cascades are recorded, transient secrets excluded',()=>{
  const d=db();try{user(d);const count=()=>d.prepare('SELECT count(*) n FROM migration_journal').get().n;const before=count();d.exec('BEGIN');try{d.exec("INSERT INTO lecture_progress(user_id,lecture_id,semester) VALUES('fixture-id','rolled-back','401')");assert.equal(count(),before+1);d.exec('ROLLBACK');}catch(e){d.exec('ROLLBACK');throw e;}assert.equal(count(),before);assert.equal(d.prepare('SELECT count(*) n FROM lecture_progress').get().n,0);
  d.exec("INSERT INTO sessions(token_hash,user_id,csrf_hash,expires_at) VALUES('fixture-hash','fixture-id','fixture-csrf','2099-01-01T00:00:00Z');INSERT INTO oauth_states(state_hash,verifier,nonce,return_path,expires_at) VALUES('state','verifier','nonce','/','2099-01-01T00:00:00Z');");assert.equal(count(),before);
  d.exec("DELETE FROM users WHERE id='fixture-id'");assert.equal(events(d,'users').at(-1).operation,'delete');assert.equal(events(d,'profiles').at(-1).operation,'delete');assert.equal(d.prepare('SELECT count(*) n FROM sessions').get().n,0);assert.deepEqual(d.prepare('PRAGMA foreign_key_check').all(),[]);
  }finally{d.close();}
});
