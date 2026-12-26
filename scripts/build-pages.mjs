import { cpSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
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
execFileSync(process.execPath, [resolve("stamp-release.mjs")], {
  cwd: output, env: { ...process.env, CF_PAGES: "1" }
});
// A top-level 404 keeps Pages from treating missing assets as SPA routes.
writeFileSync(resolve(output, "404.html"), '<title>RxFlow</title><a href="/">Page not found. Return to RxFlow</a>');
