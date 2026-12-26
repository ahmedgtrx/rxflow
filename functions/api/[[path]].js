// Pages remains the static origin. Only /api/* is forwarded to a private
// Worker service binding when the production cutover is explicitly enabled.
// Do not rewrite URL, Origin, cookies, method/body, or downstream Set-Cookie.
export async function onRequest({request,env}) {
  const url=new URL(request.url);
  const fail=(status,message)=>Response.json({data:null,error:{code:'RX503',message}},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  if(url.origin!=='https://ahmedsayed.app'||!url.pathname.startsWith('/api/'))return fail(404,'Unknown endpoint');
  if(env.RX_API_ENABLED!=='true'||!env.RX_API?.fetch)return fail(503,'Service temporarily unavailable');
  try {return await env.RX_API.fetch(request);}
  catch {return fail(503,'Service temporarily unavailable');}
}
