// Synthetic browser storage and transport: old source fence fails writes, then
// a clean page/new backend with the SAME immutable user ID retries them.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import {setImmediate as settle} from 'node:timers/promises';
const progressJS=readFileSync(new URL('../../js/progress/progress.js',import.meta.url),'utf8');
const answersJS=readFileSync(new URL('../../js/practice/wrong-answers.js',import.meta.url),'utf8');
const refusal={code:'55000',message:'RxFlow is migrating; writes temporarily paused. Retry after refreshing.'};
function storage(){ const s={}; Object.defineProperties(s,{getItem:{value:k=>Object.hasOwn(s,k)?s[k]:null},setItem:{value:(k,v)=>{s[k]=String(v);}},removeItem:{value:k=>{delete s[k];}}});return s; }
function browser(){const node=()=>({setAttribute(){},append(){},prepend(){}});return {window:{addEventListener(){}},document:{addEventListener(){},getElementById:id=>id==='main'?node():null,createElement:node}};}
function progressContext(localStorage, userId, fail, writes){const b=browser();const chain={eq(){return this;},order(){return this;},range:async()=>({data:[]}),then(resolve){resolve(fail?{error:refusal}:{error:null});}}; const client={from(table){return {select(){return chain;},upsert:async row=>{writes.push({table,row});return fail?{error:refusal}:{error:null};},delete(){writes.push({table,delete:true});return chain;}};}};const c={...b,localStorage,rxSession:{user:{id:userId}},supabaseClient:client,console:{warn(){}}};vm.createContext(c);vm.runInContext(progressJS,c);return c;}
function answerContext(localStorage,userId,fail,writes){const b=browser();const chain={select(){return this;},eq(){return this;},order(){return this;},range:async()=>({data:[]})};const client={from:()=>chain,rpc(name,payload){assert.equal(name,'merge_mcq_answer');return {async single(){writes.push(JSON.parse(JSON.stringify(payload)));return fail?{error:refusal}:{data:payload.answer};}};}};const c={...b,localStorage,questionKey:q=>q.id,crypto:webcrypto,rxSession:{user:{id:userId}},supabaseClient:client,console:{warn(){}}};vm.createContext(c);vm.runInContext(answersJS,c);return c.window.rxWrongAnswers;}

test('all four progress stores keep failed source writes and retry after same-ID re-login',async()=>{
  for(const kind of ['lecture','assignment','news','topic']){
    const s=storage(), oldWrites=[], newWrites=[]; const original=progressContext(s,'synthetic-account',true,oldWrites);
    vm.runInContext(`progressStore('${kind}','401').set('fixture-id',true)`,original); await settle();
    const marker=`rxflow:synthetic-account:401:${kind}:pending:fixture-id`;
    assert.equal(s.getItem(marker),'1'); assert.ok(oldWrites.length);
    const other=progressContext(s,'other-account',false,[]); await vm.runInContext(`progressStore('${kind}','401').refresh()`,other); await settle(); assert.equal(s.getItem(marker),'1');
    const next=progressContext(s,'synthetic-account',false,newWrites); await vm.runInContext(`progressStore('${kind}','401').refresh()`,next); await settle();
    assert.equal(s.getItem(marker),null); assert.equal(newWrites[0].row.user_id,'synthetic-account');assert.equal(newWrites[0].row[kind+'_id'],'fixture-id');
  }
});

test('pending unchecked delete and MCQ receipt survive source fence and retry with same identity',async()=>{
  const s=storage(), oldProgress=[],newProgress=[]; const old=progressContext(s,'synthetic-account',true,oldProgress);
  vm.runInContext(`progressStore('topic','401').set('fixture-id',false)`,old);await settle(); assert.equal(s.getItem('rxflow:synthetic-account:401:topic:pending:fixture-id'),'0');
  const newer=progressContext(s,'synthetic-account',false,newProgress);await vm.runInContext(`progressStore('topic','401').refresh()`,newer);await settle();assert.ok(newProgress[0].delete);assert.equal(s.getItem('rxflow:synthetic-account:401:topic:pending:fixture-id'),null);
  const prior=[],after=[];const bank=answerContext(s,'synthetic-account',true,prior);await bank.ready();bank.record({question:{id:'q'},correct:false,semester:'401'});await settle();
  const key='rxflow:mcq-answers:v1:synthetic-account';const pending=JSON.parse(s.getItem(key));assert.equal(pending.pending.q,true);assert.equal(pending.rows.q.missIds.length,1);
  const other=answerContext(s,'other-account',false,[]);await other.ready();await settle();assert.equal(JSON.parse(s.getItem(key)).pending.q,true);
  const next=answerContext(s,'synthetic-account',false,after);await next.ready();await settle();assert.ok(after.length);assert.equal(after[0].answer.user_id,'synthetic-account');assert.deepEqual(after[0].miss_ids,pending.rows.q.missIds);assert.equal(JSON.parse(s.getItem(key)).pending.q,undefined);
});
