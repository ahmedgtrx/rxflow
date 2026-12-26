import {createHash} from 'node:crypto';
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {expectedInlineHashes,staticHeaderPairs} from './static-policy.mjs';

// HTML parsing normalizes CR/LF to LF. Compare exact inline scripts in the
// final output with the reviewed hashes shared by the runtime middleware.
export function inlineScriptHashes(directory) {
  const hashes=new Set();
  for(const name of readdirSync(directory).filter(name=>name.endsWith('.html')).sort()) {
    const html=readFileSync(join(directory,name),'utf8').replace(/\r\n?/g,'\n');
    for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
      if(/\bsrc\s*=/i.test(match[1]))continue;
      if(!match[2].trim())continue;
      hashes.add(`'sha256-${createHash('sha256').update(match[2],'utf8').digest('base64')}'`);
    }
  }
  return [...hashes].sort();
}
export function staticSecurityHeaders(directory,options={}) {
  if(JSON.stringify(inlineScriptHashes(directory))!==JSON.stringify(expectedInlineHashes)) {
    throw new Error('Inline scripts have changed; review and update the approved CSP hashes before deployment.');
  }
  return '/*\n'+staticHeaderPairs(options).map(([name,value])=>`  ${name}: ${value}`).join('\n')+'\n';
}