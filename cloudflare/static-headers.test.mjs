import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,copyFileSync,writeFileSync,rmSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {inlineScriptHashes,staticSecurityHeaders} from './static-headers.mjs';
import {expectedInlineHashes,staticHeaderPairs,contentSecurityPolicy} from './static-policy.mjs';
import {onRequest} from '../functions/_middleware.js';
const root=new URL('../',import.meta.url);
test('every shipped HTML inline script matches explicitly reviewed hash set, including CRLF normalization',()=>{
  assert.deepEqual(inlineScriptHashes(fileURLToPath(root)),expectedInlineHashes);
  const text=staticSecurityHeaders(fileURLToPath(root));
  assert.match(text,/^\/\*\n/);assert.ok(text.includes(contentSecurityPolicy));assert.equal((text.match(/Strict-Transport-Security/g)||[]).length,1);
});
test('build rejects unexpected inline executable without blessing it',()=>{
  const directory=mkdtempSync(join(tmpdir(),'rxflow-csp-test-'));
  try{
    for(const name of readdirSync(root).filter(n=>n.endsWith('.html')))copyFileSync(new URL(name,root),join(directory,name));
    assert.doesNotThrow(()=>staticSecurityHeaders(directory));
    writeFileSync(join(directory,'injected.html'),'<script>unexpected()</script>');assert.throws(()=>staticSecurityHeaders(directory),/Inline scripts have changed/);
  }finally{rmSync(directory,{recursive:true,force:true});}
});
test('CSP allows only reviewed script/host, excludes unsafe-inline/eval for script, limits embed/media and disables browser permissions',()=>{
  const directives=Object.fromEntries(contentSecurityPolicy.split('; ').map(item=>{const [key,...values]=item.split(' ');return [key,values];}));
  assert.ok(!directives['script-src'].includes("'unsafe-inline'"));assert.ok(!directives['script-src'].includes("'unsafe-eval'"));assert.ok(!directives['script-src'].includes('https:'));
  assert.deepEqual(directives['script-src-attr'],["'none'"]);assert.deepEqual(directives['connect-src'],["'self'"]);assert.deepEqual(directives['frame-ancestors'],["'none'"]);
  assert.ok(directives['frame-src'].includes('https://www.youtube-nocookie.com'));assert.ok(directives['frame-src'].includes('https://drive.google.com'));
  assert.ok(directives['media-src'].includes('https://media.ahmedsayed.app'));assert.ok(directives['img-src'].includes('https://*.googleusercontent.com'));
  const h=new Headers(staticHeaderPairs());assert.equal(h.get('Strict-Transport-Security'),'max-age=31536000');assert.equal(h.get('X-Frame-Options'),'DENY');assert.match(h.get('Permissions-Policy'),/camera=\(\)/);
  assert.ok(new Headers(staticHeaderPairs({reportOnly:true})).has('Content-Security-Policy-Report-Only'));
});
test('public Pages middleware applies all static headers; API status/redirect/multiple cookies are preserved exactly',async()=>{
  const upstream=new Response('page',{headers:{'Cache-Control':'public, max-age=0'}});
  const context={request:new Request('https://ahmedsayed.app/'),env:{},next:async()=>upstream};
  const page=await onRequest(context);assert.equal(await page.text(),'page');for(const [name,value] of staticHeaderPairs())assert.equal(page.headers.get(name),value);
  const origin='https://ahmedsayed.app';const apiResponse=new Response(null,{status:303,headers:[['Location','/library'],['Set-Cookie','fixture0=1; Secure'],['Set-Cookie','fixture1=2; Secure']]});
  const api=await onRequest({request:new Request(origin+'/api/auth/callback'),env:{},next:async()=>apiResponse});assert.equal(api,apiResponse);assert.equal(api.headers.getSetCookie().length,2);
});