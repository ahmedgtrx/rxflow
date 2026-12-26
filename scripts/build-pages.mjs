import { cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import {staticSecurityHeaders} from "../cloudflare/static-headers.mjs";

// Publish only the browser files. Never serve SQL, tests or repository metadata.
const output = resolve("dist");
mkdirSync(output, { recursive: true });
if (readdirSync(output).length) throw new Error("Build into an empty dist directory");
const pages = readdirSync(".").filter(name => name.endsWith(".html"));
for (const file of [...pages, "assets", "content", "css", "js", "favicon.ico", "manifest.webmanifest", "sw.js"]) {
  cpSync(file, resolve(output, file), { recursive: true });
}
// Explicit staging build only. No URL/localStorage feature flag, no fallback
// to the wrong account backend, and no change to the normal Pages build.
if (process.env.RXFLOW_CLOUDFLARE_BACKEND === "1") {
  for (const page of pages) {
    const path=resolve(output,page), source=readFileSync(path,"utf8");
    const replaced=source.replace(/<script[^>]*src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[^"\s]+\/dist\/umd\/supabase\.js"[^>]*><\/script>/g,
      '<script src="js/core/cloudflare-client.js"></script>')
      .replace(/<link[^>]*href="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[^"\s]+\/dist\/umd\/supabase\.js"[^>]*>/g,
      '<link rel="preload" as="script" href="js/core/cloudflare-client.js">');
    if(replaced!==source) writeFileSync(path,replaced);
  }
  writeFileSync(resolve(output,'js/core/supabase-client.js'),'// Cloudflare-backend build.\nconst supabaseClient = window.RxCloudflareClient;\n' + (process.env.RXFLOW_PUSH_MIGRATION === '1' ? 'window.RxFlowPushMigration = true;\n' : ''));
}
// Canonical Pages routing covers all paths to ensure normalized/encoded academic
// aliases cannot bypass the middleware. Public paths do not touch the auth service.
if (process.env.RXFLOW_PAGES_API_PROXY === '1') {
  if (process.env.RXFLOW_CLOUDFLARE_BACKEND !== '1') throw new Error('Pages API proxy requires the Cloudflare frontend build');
  writeFileSync(resolve(output,'_routes.json'),JSON.stringify({version:1,include:['/*'],exclude:[]}));
}
execFileSync(process.execPath, [resolve("stamp-release.mjs")], {
  cwd: output, env: { ...process.env, CF_PAGES: "1" }
});
// A top-level 404 keeps Pages from treating missing assets as SPA routes.
writeFileSync(resolve(output, "404.html"), '<title>RxFlow</title><a href="/">Page not found. Return to RxFlow</a>');

if (process.env.RXFLOW_PAGES_API_PROXY === "1") writeFileSync(resolve(output,"_headers"),staticSecurityHeaders(output));
