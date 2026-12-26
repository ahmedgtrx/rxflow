// Compatibility adapter for the existing RxFlow query call sites. This file
// is loaded only by an explicit Cloudflare-backend staging build. The Worker,
// not this adapter, validates every query, role, scope and account.
(() => {
  let currentSession = null;
  let csrfToken = null;
  let sessionRequest;
  const listeners = new Set();
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('rxflow-cloudflare-session') : null;
  const error = (message, code='RX503') => ({data:null,error:{message,code}});
  async function getSession() {
    if (!sessionRequest) sessionRequest = (async () => {
      try {
        const response = await fetch('/api/auth/session',{credentials:'same-origin',cache:'no-store'});
        if (!response.ok) return error('Could not load your account');
        const data = await response.json();
        currentSession = data.session ?? null;
        csrfToken = currentSession?.csrf_token ?? null;
        return {data:{session:currentSession},error:null};
      } catch { return error('Could not load your account'); }
    })().finally(() => {sessionRequest = null;});
    return sessionRequest;
  }
  async function send(query) {
    if (!csrfToken) {
      const session = await getSession();
      if (session.error || !csrfToken) return error('Sign in first','42501');
    }
    try {
      const response = await fetch('/api/query', {
        method:'POST',credentials:'same-origin',cache:'no-store',
        headers:{'Content-Type':'application/json','X-CSRF-Token':csrfToken},body:JSON.stringify(query)
      });
      const result = await response.json();
      if (response.status === 401 || response.status === 403 && result.error?.message === 'Request verification failed') {
        const before = currentSession?.user?.id;
        await getSession();
        if (before !== currentSession?.user?.id) fire(currentSession?'SIGNED_IN':'SIGNED_OUT');
        // Never retry a write automatically after account/CSRF changes.
      }
      return result;
    } catch { return error('Request could not be completed'); }
  }
  function fire(event){for(const fn of listeners)fn(event,currentSession);}
  if(channel) channel.onmessage=async()=>{
    const before=currentSession?.user?.id;
    const result=await getSession();
    if(!result.error&&before!==currentSession?.user?.id)fire(currentSession?'SIGNED_IN':'SIGNED_OUT');
  };
  class Query {
    constructor(table,rpc,args){this.request=rpc?{operation:'rpc',rpc,args,filters:[],order:[]}:{operation:'select',table,filters:[],order:[]};}
    select(columns='*'){this.request.columns=columns;return this;}
    insert(args){return this.write('insert',args);}
    upsert(args,options){return this.write('upsert',args,options);}
    update(args){return this.write('update',args);}
    delete(){return this.write('delete');}
    write(operation,args,options){Object.assign(this.request,{operation,args,options});return this;}
    eq(column,value){this.request.filters.push({column,op:'eq',value});return this;}
    order(column,{ascending=true}={}){this.request.order.push({column,ascending});return this;}
    range(from,to){this.request.offset=from;this.request.limit=to-from+1;return this;}
    single(){this.request.single='single';return this;}
    maybeSingle(){this.request.single='maybeSingle';return this;}
    then(resolve,reject){this.result??=send(this.request);return this.result.then(resolve,reject);}
  }
  window.RxCloudflareClient = {
    from:table=>new Query(table),rpc:(name,args={})=>new Query(undefined,name,args),
    auth:{
      getSession,
      async signInWithOAuth({provider}){
        if(provider!=='google')return error('Unsupported sign-in provider','22023');
        const next=new URLSearchParams(location.search).get('next')||'';
        location.assign('/api/auth/start?'+new URLSearchParams({next}));
        return {data:null,error:null};
      },
      async signOut(){
        try {
          if(!csrfToken) await getSession();
          if(!currentSession)return {error:null};
          const response=await fetch('/api/auth/logout',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'X-CSRF-Token':csrfToken}});
          if(!response.ok)return error('Sign-out failed');
          currentSession=csrfToken=null;channel?.postMessage('changed');
          // The current page's existing signOutNow finishes its own redirect.
          return {error:null};
        } catch {return error('Sign-out failed');}
      },
      onAuthStateChange(listener){listeners.add(listener);return {data:{subscription:{unsubscribe:()=>listeners.delete(listener)}}};}
    }
  };
})();
