import { readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

// Stamp only the deployment copy. Local development needs no build.
if (process.env.VERCEL === "1" || process.env.CF_PAGES === "1") {
  const version = process.env.CF_PAGES_COMMIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA || randomUUID();
  const source = readFileSync("js/core/auth.js", "utf8");
  if (!source.includes("__RXFLOW_RELEASE__")) throw new Error("Missing release marker");
  writeFileSync("js/core/auth.js", source.replace("__RXFLOW_RELEASE__", version));
  writeFileSync("release.json", JSON.stringify({ version }));
}
