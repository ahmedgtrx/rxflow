import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const auth=readFileSync(new URL('../js/core/auth.js',import.meta.url),'utf8');
const source=auth.slice(auth.indexOf('const pushOwnerKey'),auth.indexOf('const rxAuthReady')) + auth.slice(auth.indexOf('async function clearDevicePush'),auth.indexOf('async function startSession'));
function fixture({owner='alice',active=true,origin='https://ahmedsayed.app',sub=true}={}){
  const values=new Map(owner?[['rxflow:push-owner',owner]]:[]); let subscribed=sub;let remote=0,clock=Date.now();
  const localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  const subscription={endpoint:'https://example.invalid/fixture',unsubscribe:async()=>{subscribed=false}};
  const ctx=vm.createContext({window:{PushManager:{},RxFlowPushMigration:active},location:{origin},localStorage,Date:{now:()=>clock},navigator:{serviceWorker:{getRegistration:async()=>({pushManager:{getSubscription:async()=>subscribed?subscription:null}})}},supabaseClient:{rpc:async()=>{remote++;return {error:null}}},console});
  vm.runInContext(source,ctx);
  return {reconcile:(user,initial=true)=>ctx.reconcileDevicePush(user,initial),pending:user=>ctx.pushMigrationPending(user),finish:()=>ctx.finishPushMigration(),clear:()=>ctx.clearDevicePush(null,true),subscribed:()=>subscribed,owner:()=>values.get('rxflow:push-owner'),advance:ms=>{clock+=ms},remote:()=>remote};
}
test('original apex migration preserves pending signed-out device and same-account sign-in',async()=>{
  const f=fixture();await f.reconcile(undefined);assert.equal(f.subscribed(),true);assert.equal(f.pending('alice'),true);await f.reconcile('alice');assert.equal(f.subscribed(),true);assert.equal(f.pending('alice'),true);f.finish();await f.reconcile('alice');assert.equal(f.subscribed(),true);
});
test('wrong account or explicit logout retires old device and does not recreate pending marker',async()=>{
  const f=fixture();await f.reconcile(undefined);await f.reconcile('bob');assert.equal(f.subscribed(),false);assert.equal(f.owner(),undefined);assert.equal(f.pending('alice'),false);
  const g=fixture();await g.reconcile('alice');await g.clear();assert.equal(g.subscribed(),false);assert.equal(g.remote(),1);assert.equal(g.pending('alice'),false);
});
test('pending migration expires and never preserves on other origin or ordinary builds',async()=>{
  const f=fixture();await f.reconcile(undefined);f.advance(8*86400000);await f.reconcile(undefined);assert.equal(f.subscribed(),false);assert.equal(f.pending('alice'),false);
  for(const options of [{active:false},{origin:'https://preview.example.invalid'},{owner:null}]){const g=fixture(options);await g.reconcile(undefined);assert.equal(g.subscribed(),false)}
});
