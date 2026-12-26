import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {handlePersonal,mergeAnswer} from './personal.mjs';

// Emulate the D1 API atop SQLite. A batch is a single serialized transaction;
// the promise is resolved only after commit. No actual accounts are used.
export class LocalD1 {
  constructor(){this.sql=new DatabaseSync(':memory:');this.sql.exec(readFileSync(new URL('./migrations/0001_rxflow.sql',import.meta.url),'utf8'));}
  prepare(sql){let values=[],db=this.sql;const run=()=>{const statement=db.prepare(sql);if(statement.columns().length)return {results:statement.all(...values).map(row=>({...row})),success:true};const meta=statement.run(...values);return {results:[],meta:{changes:meta.changes},success:true};};return {bind(...args){values=args;return this;},first:async()=>run().results[0]??null,all:async()=>run(),run:async()=>run(),_run:run};}
  async batch(statements){this.sql.exec('BEGIN');try{const result=statements.map(stmt=>stmt._run());this.sql.exec('COMMIT');return result;}catch(error){this.sql.exec('ROLLBACK');throw error;}}
}
const A={id:'fixture-1'},B={id:'fixture-2'};
const receipt=()=>crypto.randomUUID();
function setup(){const db=new LocalD1();for(const user of [A,B]){db.sql.prepare('INSERT INTO users(id,google_sub,email) VALUES(?,?,?)').run(user.id,user.id,`${user.id}@example.test`);db.sql.prepare('INSERT INTO profiles(id) VALUES(?)').run(user.id);}return db;}
const eq=(column,value)=>({column,op:'eq',value});
const request=(db,user,table,operation,extra={})=>handlePersonal({db,user,table,operation,...extra});
const answer=(user,extra={})=>({user_id:user.id,question_key:'fixture-q',semester:'401',set_key:'chest',set_name:'Chest',last_correct:false,wrong_count:1,first_wrong_at:'2026-01-01T00:00:01Z',last_answered_at:'2026-01-01T00:00:01Z',mastered_at:null,...extra});

test('progress is account scoped, bulk import is atomic and duplicate-safe',async()=>{
  const db=setup();const row={user_id:A.id,lecture_id:'401-l1',semester:'401'};
  await request(db,A,'lecture_progress','upsert',{args:[row,row]});
  assert.deepEqual((await request(db,A,'lecture_progress','select',{columns:'lecture_id',filters:[eq('semester','401')]})).data,[{lecture_id:'401-l1'}]);
  assert.deepEqual((await request(db,B,'lecture_progress','select',{columns:'lecture_id'})).data,[]);
  await assert.rejects(request(db,B,'lecture_progress','delete',{filters:[eq('user_id',A.id),eq('lecture_id','401-l1')]}),/Account mismatch/);
  await assert.rejects(request(db,A,'lecture_progress','upsert',{args:[{...row,lecture_id:'new'},{...row,user_id:B.id}]}),/Account mismatch/);
  assert.equal(db.sql.prepare('SELECT count(*) n FROM lecture_progress').get().n,1);
  await assert.rejects(request(db,A,'lecture_progress','delete'),/Explicit progress ID/);
  await request(db,A,'lecture_progress','delete',{filters:[eq('user_id',A.id),eq('lecture_id','401-l1')]});
  assert.equal(db.sql.prepare('SELECT count(*) n FROM lecture_progress').get().n,0);
});
test('profiles cannot be impersonated or change semester using ordinary update',async()=>{
  const db=setup();await assert.rejects(request(db,A,'profiles','update',{args:{semester:'402'},filters:[eq('id',A.id)]}),/Unsupported fields/);
  await assert.rejects(request(db,B,'profiles','select',{columns:'*',filters:[eq('id',A.id)]}),/Account mismatch/);
  const result=await handlePersonal({db,user:A,operation:'rpc',rpc:'set_my_semester',args:{p_semester:'401'}});assert.equal(result.data,'401');
  assert.equal((await request(db,A,'profiles','select',{columns:'semester',single:'single'})).data.semester,'401');
  assert.equal((await request(db,B,'profiles','select',{columns:'semester',single:'single'})).data.semester,null);
  await assert.rejects(request(db,A,'profiles','update',{args:{migrated_at:'2026-01-01T01:02:03Z'},filters:[]}),/Explicit profile ID/);
});
test('MCQ merge retains earliest miss and latest answer, duplicates and concurrent distinct receipts',async()=>{
  const db=setup(),r1=receipt(),r2=receipt(),r3=receipt();
  const saved=await mergeAnswer(db,A,{answer:answer(A),miss_ids:[r1,r1]});assert.equal(saved.wrong_count,1);
  const retry=await mergeAnswer(db,A,{answer:answer(A),miss_ids:[r1]});assert.equal(retry.wrong_count,1);
  const correct=answer(A,{last_correct:true,last_answered_at:'2026-01-01T00:00:02Z',mastered_at:'2026-01-01T00:00:02Z'});
  await mergeAnswer(db,A,{answer:correct,miss_ids:[]});
  await Promise.all([mergeAnswer(db,A,{answer:answer(A,{first_wrong_at:'2026-01-01T00:00:00.999999Z'}),miss_ids:[r2]}),mergeAnswer(db,A,{answer:answer(A),miss_ids:[r3]})]);
  const row=(await request(db,A,'mcq_answers','select',{columns:'*'})).data[0];
  assert.equal(row.wrong_count,3);assert.equal(row.last_correct,true);assert.equal(row.first_wrong_at,'2026-01-01T00:00:00.999999Z');assert.equal(row.last_answered_at,'2026-01-01T00:00:02.000000Z');
  assert.equal(db.sql.prepare('SELECT count(*) n FROM mcq_miss_receipts WHERE merge_batch_id IS NOT NULL').get().n,0);
  await assert.rejects(mergeAnswer(db,B,{answer:answer(A),miss_ids:[receipt()]}),/Account mismatch/);
  await mergeAnswer(db,B,{answer:answer(B),miss_ids:[r1]}); // receipts scoped by account
  assert.equal((await request(db,B,'mcq_answers','select',{columns:'*'})).data[0].wrong_count,1);
});
test('MCQ receipts rolled back if answer fails, never direct write history',async()=>{
  const db=setup();const miss=receipt();
  db.sql.exec("CREATE TRIGGER fail_test BEFORE INSERT ON mcq_answers BEGIN SELECT raise(ABORT,'test merge failed'); END");
  await assert.rejects(mergeAnswer(db,A,{answer:answer(A),miss_ids:[miss]}),/test merge failed/);
  assert.equal(db.sql.prepare('SELECT count(*) n FROM mcq_miss_receipts').get().n,0);
  await assert.rejects(request(db,A,'mcq_answers','update',{args:{wrong_count:2}}),/Use merge/);
});
