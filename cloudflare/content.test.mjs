import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {handleContent} from './content.mjs';
const migration=readFileSync(new URL('./migrations/0001_rxflow.sql',import.meta.url),'utf8');
class LocalD1 {
  constructor(){this.raw=new DatabaseSync(':memory:');this.raw.exec(migration);}
  prepare(sql){let params=[];const db=this.raw;return {
    bind(...values){params=values;return this;},
    async all(){return {results:db.prepare(sql).all(...params)};},
    async run(){const r=db.prepare(sql).run(...params);return {results:[],meta:{changes:r.changes}};},
    execute(){const q=db.prepare(sql);if(/RETURNING\s/i.test(sql)){const rows=q.all(...params);return {results:rows,meta:{changes:rows.length}};}const r=q.run(...params);return {results:[],meta:{changes:r.changes}};}
  };}
  async batch(statements){this.beforeBatch?.();this.raw.exec('BEGIN IMMEDIATE');try{const out=statements.map(s=>s.execute());this.raw.exec('COMMIT');return out;}catch(e){this.raw.exec('ROLLBACK');throw e;}}
}
const eq=(column,value)=>({column,op:'eq',value});
function setup(){
  const db=new LocalD1(); db.raw.prepare('INSERT INTO push_config(public_key) VALUES(?)').run('B'+'A'.repeat(86)); const users=['owner','admin','other','student','newadmin'];
  for(const u of users) db.raw.prepare('INSERT INTO users(id,google_sub,email) VALUES(?,?,?)').run(u,'subject-'+u,u+'@example.test');
  db.raw.prepare('INSERT INTO site_admins(user_id,semesters) VALUES(?,?)').run('owner',null);
  db.raw.prepare('INSERT INTO site_admins(user_id,semesters) VALUES(?,?)').run('admin','["401"]');
  db.raw.prepare('INSERT INTO site_admins(user_id,semesters) VALUES(?,?)').run('other','["402"]');
  function query(u,request){return handleContent({...request,db,user:u?{id:u,email:u+'@example.test'}:null,isOwner:u==='owner',isAdmin:async term=>u==='owner'||!!db.raw.prepare('SELECT 1 FROM site_admins WHERE user_id=? AND (semesters IS NULL OR EXISTS(SELECT 1 FROM json_each(semesters) WHERE value=?))').get(u??'',term)});}
  function topic(id,semester='401',extra={}){db.raw.prepare('INSERT INTO news_topics(id,semester,title,position,status,hidden,subject_id) VALUES(?,?,?,?,?,?,?)').run(id,semester,id,extra.position??0,extra.status??'covered',extra.hidden??0,extra.subject_id??'med');}
  return {db,query,topic};
}
const error=(r,code)=>assert.equal(r.error?.code,code,JSON.stringify(r));
const ok=r=>assert.equal(r.error,null,JSON.stringify(r));
test('content reads honor hidden row and role visibility; reject arbitrary columns',async()=>{
  const {query,topic}=setup();topic('a');topic('private','401',{hidden:1});topic('b','402',{hidden:1});
  const req={table:'news_topics',operation:'select',columns:'id,hidden',order:[{column:'id'}]};
  const ids=async(u)=>{const r=await query(u,req);ok(r);return r.data.map(row=>[row.id,row.hidden]);};
  assert.deepEqual(await ids('student'),[['a',false]]);assert.deepEqual(await ids('admin'),[['a',false],['private',true]]);assert.deepEqual(await ids('owner'),[['a',false],['b',true],['private',true]]);assert.deepEqual(await ids(null),[['a',false]]);
  error(await query('student',{...req,columns:'updated_by'}),'22023');error(await query('admin',{...req,filters:[eq('id; DROP TABLE users','a')]}),'22023');
});
test('news insert & typed links, update, mark covered, audit; semester and role checks',async()=>{
  const {query,db}=setup();const insert={operation:'insert',table:'news_topics',args:{id:'topic1',semester:'401',title:'X',status:'upcoming',lecture_date:'2027-01-01',links:[{kind:'youtube',url:'https://www.youtube.com/playlist?list=PLabcdefghijkl'}]}};
  error(await query('student',insert),'42501');error(await query('other',insert),'42501');ok(await query('admin',insert));
  const data=await query('student',{operation:'select',table:'news_topics',columns:'id,links,status,lecture_date',filters:[eq('semester','401')]});ok(data);assert.equal(data.data[0].links[0].kind,'youtube');
  const bad={...insert,args:{...insert.args,id:'bad',links:[{kind:'drive',url:'https://drive.google.com.evil.test/x'}]}};error(await query('admin',bad),'22023');
  const mark={operation:'update',table:'news_topics',args:{status:'covered',lecture_date:null},filters:[eq('id','topic1'),eq('semester','401'),eq('hidden',false),eq('status','upcoming')],columns:'id',single:'single'};
  error(await query('other',mark),'42501');ok(await query('admin',mark));error(await query('admin',mark),'PGRST116');
  error(await query('admin',{...mark,args:{semester:'402'},filters:[eq('id','topic1')]}),'42501');
  error(await query('admin',{...mark,filters:[eq('semester','401')]}),'22023');
  assert.equal(db.raw.prepare('SELECT count(*) n FROM news_edits').get().n,2);
  assert.equal(db.raw.prepare('SELECT updated_by FROM news_topics').get().updated_by,null);
  assert.equal(db.raw.prepare('SELECT count(*) n FROM push_sources').get().n,1);
});
test('scoped news upsert never moves or touches another semester; existing update never re-enqueues',async()=>{
  const {query,db}=setup();const req={operation:'upsert',table:'news_items',args:{id:'n',semester:'401',title:'New',subject_ids:['med']}};
  ok(await query('admin',req));ok(await query('admin',{...req,args:{...req.args,title:'Edited'}}));
  error(await query('other',{...req,args:{...req.args,semester:'402'}}),'42501');
  error(await query('admin',{...req,args:{...req.args,semester:'402'}}),'42501');
  assert.equal(db.raw.prepare('SELECT count(*) n FROM push_sources').get().n,1);
  assert.equal(db.raw.prepare('SELECT title FROM news_items').get().title,'Edited');
  assert.equal(db.raw.prepare('SELECT count(*) n FROM news_edits').get().n,2);
});

test('role revocation before first insert cannot enqueue or write',async()=>{
  const {query,db}=setup(); db.beforeBatch=()=>db.raw.prepare('DELETE FROM site_admins WHERE user_id=?').run('admin');
  error(await query('admin',{operation:'insert',table:'news_topics',args:{id:'race',semester:'401',title:'Race'}}),'42501');
  for(const table of ['news_topics','news_edits','push_sources','push_batches']) assert.equal(db.raw.prepare(`SELECT count(*) n FROM ${table}`).get().n,0);
});
test('news seed is idempotent, atomic, audited and never enqueues',async()=>{
  const {query,db}=setup(); const req={operation:'rpc',rpc:'seed_news',args:{p_semester:'401',p_topics:[{id:'a',semester:'402',title:'A',position:1,status:'upcoming',lecture_date:'2027-01-01'},{id:'b',title:'B',position:2}],p_items:[{id:'i',title:'I',subject_ids:['med']}]}};
  error(await query('other',req),'42501');ok(await query('admin',req));
  assert.equal(db.raw.prepare('SELECT count(*) n FROM news_topics WHERE semester=?').get('401').n,2);
  assert.equal(db.raw.prepare('SELECT status FROM news_topics WHERE id=?').get('a').status,'upcoming');
  assert.equal(db.raw.prepare('SELECT count(*) n FROM news_edits').get().n,3);assert.equal(db.raw.prepare('SELECT count(*) n FROM push_sources').get().n,0);
  ok(await query('admin',{...req,args:{...req.args,p_topics:[{id:'c',title:'C'}]}}));assert.equal(db.raw.prepare('SELECT count(*) n FROM news_topics').get().n,2);
  error(await query('other',{...req,args:{p_semester:'402',p_topics:[{id:'bad',title:''}],p_items:[]}}),'22023');assert.equal(db.raw.prepare('SELECT count(*) n FROM news_imports').get().n,1);
});
test('reorder swaps slots, preserves interleaved rows, rejects stale/ mixed-status and out-of-scope',async()=>{
  const {query,db,topic}=setup();topic('a','401',{position:0});topic('interleaved','401',{position:1,subject_id:'sur'});topic('c','401',{position:2});topic('d','401',{position:4,status:'upcoming'});
  const snap=()=>db.raw.prepare('SELECT id,subject_id,branch,lecture_id,status FROM news_topics WHERE semester=? AND hidden=0 ORDER BY position,id').all('401').map(r=>[r.id,r.subject_id??'',r.branch??'',r.lecture_id??'',...(r.status==='upcoming'?['upcoming']:[])]);
  const req={operation:'rpc',rpc:'reorder_topics',args:{p_semester:'401',p_original_ids:['a','c'],p_ordered_ids:['c','a'],p_snapshot:snap()}};
  error(await query('other',req),'42501');ok(await query('admin',req));assert.deepEqual(snap().map(r=>r[0]),['c','interleaved','a','d']);error(await query('admin',req),'PT409');
  assert.equal(db.raw.prepare('SELECT count(*) n FROM news_edits').get().n,2);
  error(await query('admin',{...req,args:{...req.args,p_original_ids:['a','d'],p_ordered_ids:['d','a'],p_snapshot:snap()}}),'22023');
  // If another editor changes a grouping field after validation but before the D1 batch,
  // CAS must reject the stale reorder rather than overwrite that concurrent edit.
  db.beforeBatch=()=>db.raw.prepare('UPDATE news_topics SET branch=? WHERE id=?').run('new','interleaved');
  error(await query('admin',{...req,args:{...req.args,p_original_ids:['c','a'],p_ordered_ids:['a','c'],p_snapshot:snap()}}),'PT409');
  assert.deepEqual(snap().map(r=>r[0]),['c','interleaved','a','d']);assert.equal(db.raw.prepare('SELECT count(*) n FROM news_edits').get().n,2);
});
test('exam and assignment writes retain scope, conflict and stale semantics',async()=>{
  const {query}=setup();const req={operation:'insert',table:'exam_schedule',args:{semester:'401',subject_id:'med401',exam_type:'midterm',exam_date:'2027-02-01'},columns:'id,semester,subject_id,exam_type,exam_date',single:'maybeSingle'};
  const first=await query('admin',req);ok(first);assert.match(first.data.id,/^[0-9a-f-]{36}$/);error(await query('admin',req),'23505');
  const id=first.data.id;const update={...req,operation:'update',args:{...req.args,semester:'402'},filters:[eq('id',id)]};error(await query('admin',update),'42501');error(await query('other',update),'42501');ok(await query('owner',update));
  const deletion={operation:'delete',table:'exam_schedule',columns:'id',filters:[eq('id',id)]};error(await query('admin',deletion),'42501');ok(await query('other',deletion));assert.deepEqual((await query('other',deletion)).data,[]);
  const assignment={operation:'insert',table:'assignments',args:{id:'x',semester:'401',title:'X',due_date:'2027-02-01',link_url:'https://example.test/r'},columns:'id',single:'single'};
  ok(await query('admin',assignment));error(await query('admin',{...assignment,args:{...assignment.args,id:'y',link_url:'http://example.test'}}),'22023');error(await query('other',{...assignment,operation:'update',args:{hidden:true},filters:[eq('id','x')]}),'42501');ok(await query('admin',{...assignment,operation:'update',args:{hidden:true},filters:[eq('id','x')]}));
  const student=await query('student',{operation:'select',table:'assignments',columns:'id',filters:[eq('semester','401'),eq('hidden',false)]});ok(student);assert.deepEqual(student.data,[]);
});
test('owner may add only a known verified identity, students cannot list roles, owner cannot be removed',async()=>{
  const {query,db}=setup();const req={operation:'insert',table:'site_admins',args:{email:'newadmin@example.test',semesters:['401'],added_by:'spoof@example.test'}};
  error(await query('admin',req),'42501');error(await query('owner',{...req,args:{...req.args,email:'absent@example.test'}}),'22023');ok(await query('owner',req));
  assert.deepEqual(db.raw.prepare('SELECT semesters,added_by FROM site_admins WHERE user_id=?').get('newadmin').semesters,'["401"]');
  assert.equal(db.raw.prepare('SELECT added_by FROM site_admins WHERE user_id=?').get('newadmin').added_by,'owner@example.test');
  const select={operation:'select',table:'site_admins',columns:'email,semesters,created_at',order:[{column:'email',ascending:true}]};error(await query('student',select),'42501');const list=await query('owner',select);ok(list);assert.deepEqual(list.data.find(x=>x.email==='newadmin@example.test').semesters,['401']);
  error(await query('owner',{operation:'delete',table:'site_admins',filters:[eq('email','owner@example.test')]}),'42501');ok(await query('owner',{operation:'delete',table:'site_admins',filters:[eq('email','newadmin@example.test')]}));
});

test('all currently shipped static news files can be seeded through the actual frontend row conversion',async()=>{
  const {query,db}=setup();let total=0;
  for(const semester of ['101','102','201','202','301','302','401','402','501','502']){
    const ctx=vm.createContext({window:{},URL,Date});
    for(const file of ['js/shared/topic-links.js','js/news/news-store.js',`content/${semester}/news.js`]) vm.runInContext(readFileSync(new URL(`../${file}`,import.meta.url),'utf8'),ctx);
    const args=vm.runInContext(`({p_semester:'${semester}',p_topics:window.newsDataBySemester['${semester}'].topics.map((t,position)=>topicToRow({...t,position},'${semester}')),p_items:window.newsDataBySemester['${semester}'].items.map((t,position)=>newsItemToRow({...t,position},'${semester}'))})`,ctx);
    // JSON roundtrip is the same browser-to-worker wire representation.
    const rows=JSON.parse(JSON.stringify(args)); total+=rows.p_topics.length+rows.p_items.length;
    ok(await query('owner',{operation:'rpc',rpc:'seed_news',args:rows}));
  }
  const saved=db.raw.prepare('SELECT count(*) n FROM news_topics').get().n+db.raw.prepare('SELECT count(*) n FROM news_items').get().n;
  assert.equal(saved,total);assert.equal(db.raw.prepare('SELECT count(*) n FROM push_sources').get().n,0);
});
test('reorder breaks position ties with stable global old order, and updates all affected slots',async()=>{
  const {query,db,topic}=setup();topic('a','401',{position:0});topic('b','401',{position:0,subject_id:'sur'});topic('c','401',{position:0});topic('d','401',{position:5});
  const snapshot=[['a','med','',''],['b','sur','',''],['c','med','',''],['d','med','','']];
  ok(await query('admin',{operation:'rpc',rpc:'reorder_topics',args:{p_semester:'401',p_original_ids:['a','c'],p_ordered_ids:['c','a'],p_snapshot:snapshot}}));
  assert.deepEqual(db.raw.prepare('SELECT id,position FROM news_topics ORDER BY position,id').all().map(r=>[r.id,r.position]),[['c',0],['b',1],['a',2],['d',3]]);
});
