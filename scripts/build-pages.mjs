import { cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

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
  writeFileSync(resolve(output,'js/core/supabase-client.js'),'// Cloudflare-backend staging build.\nconst supabaseClient = window.RxCloudflareClient;\n');
}
execFileSync(process.execPath, [resolve("stamp-release.mjs")], {
  cwd: output, env: { ...process.env, CF_PAGES: "1" }
});
// A top-level 404 keeps Pages from treating missing assets as SPA routes.
writeFileSync(resolve(output, "404.html"), '<title>RxFlow</title><a href="/">Page not found. Return to RxFlow</a>');
