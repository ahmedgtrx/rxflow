# RxFlow: staged Cloudflare replacement

This worktree is isolated from main at `932bf2b`. No deployment, data export, live setting change or account migration is implied. The existing Pages/R2 frontend and Supabase backend remain authoritative until a separately approved cutover. See [MIGRATION-DATA.md](MIGRATION-DATA.md) for the source inventory and reconciliation/rollback plan.

## Staged architecture

- Worker serves allowlisted `/api/auth/*` and `/api/query`; built static assets are passed to the `ASSETS` binding. Exact HTTPS origin, opaque hashed server-side sessions, strict CSRF header/origin, verified Google OIDC RS256 token, nonce/state and PKCE; imported Google `sub` resolves immutable original user ID. Unknown subjects are disabled by default. A changed email does not attach an existing account or grant owner privileges.
- D1 schema contains account, profile, user progress, news/assignment/exam data, immutable roles, private audit, MCQ receipt/merge, and push state. No browser-facing arbitrary SQL. Every application query is explicitly allowlisted with prepared statements; mutation role checks and news audit/enqueue are transaction-local. A synthetic per-request receipt batch identifies which misses are genuinely new, then removes its internal marker in the same atomic transaction.
- Browser compatibility adapter keeps existing application workflows; `RXFLOW_CLOUDFLARE_BACKEND=1` in an explicit staging build replaces the Supabase CDN script/preload and client config. Default Pages build continues to use Supabase. No runtime user-selectable switch. The source tree still contains legacy Supabase migration code and shared notification payload utility until cutover.
- Push delivery is disabled by default: no staging cron, no VAPID secrets, no real endpoints/notifications. Existing browser subscriptions require the same original VAPID key in the future production deployment; do not rotate it casually.

## Local test and private staging

Run `node --test scripts/*.test.mjs cloudflare/*.test.mjs` from the repo root. With a newly empty `dist`, set `RXFLOW_CLOUDFLARE_BACKEND=1` and `CF_PAGES_COMMIT_SHA` to the staging revision, then run `node scripts/build-pages.mjs`. The normal Pages build is intentionally unchanged unless that switch is set.

Run `node cloudflare/runtime.test.cjs` with Node 24, Miniflare and Playwright (resolve through `MINIFLARE_PATH`/`PLAYWRIGHT_PATH` if installed outside this checkout). The runner creates ephemeral workerd D1, synthetic identities and opaque fixture sessions, verifies cross-user/role boundaries and concurrent MCQ receipts, and opens the real staged Library/Profile through Chromium. It blocks Supabase network requests. No real data or notification sends.

The distinct remote staging origin is `https://rxflow-d1-staging.01030469634ee.workers.dev`; its exact Google OAuth redirect URI is `/api/auth/callback` on that HTTPS origin. Use a distinct, test-only Google OAuth client, with only authorized test identities; register the callback for that client, not the production Supabase client. Populate no real account rows or push subscriptions. A test-only owner ID and Google subject mapping must be explicitly established. Keep `ALLOW_NEW_USERS=false` except deliberate test-only enrollment. No credentials in source, shell history, logs, or browser messages.

The included `wrangler.staging.example.jsonc` is a non-deployable example until a distinct D1 ID is inserted. Its public routes and previews are deliberately disabled. Prefer Cloudflare Access. Where Access setup is unavailable, the Worker supports a staging-only HTTPS Basic challenge with a random 256-bit password and server-side SHA-256 header hash. Missing hash/config fails closed; `run_worker_first=true` is mandatory for every asset, API and HTML request; no alternate preview URL; private/no-store/noindex response. Even with the outer gate, ordinary Google OAuth and per-user sessions are still required (no test auth endpoint). Verify denied requests before private staging use. No production DNS changes. Verify actual Google OAuth callback, session renewal/logout, alternate preview leakage, app navigation and real D1 writes against only test accounts. Keep push disabled; use a separate explicitly consenting test device for provider delivery and separate test VAPID pair before production, then plan original VAPID migration.

## Operation mapping and release gates

| Supabase backend | Staged equivalent |
|---|---|
| Google OAuth/Auth + profiles | `/api/auth/*`, `users`, `profiles`, `sessions`, `oauth_states`; original mapping by Google subject |
| `is_site_owner`, `is_semester_admin`, `set_my_semester` | owner immutable ID and scoped roles; self-only semester RPC |
| lecture/topic/assignment/news progress | account-keyed D1 rows; explicit owner check; bulk import idempotent; upcoming check restriction |
| `news_topics`, `news_items`, `news_imports`, `seed_news`, `reorder_topics` | typed-source validation; soft hide; transaction-local role checks; audit; one-time import; snapshot CAS reorder |
| assignments and exam schedule | scoped insert/update/hide or exam deletion; date/unique constraints and stale-result parity |
| site admins | owner-only management; known verified user ID mapping; future pending admin grants require explicit secure enrollment flow |
| `mcq_answers`, `merge_mcq_answer`, `mcq_miss_receipts` | per-account receipt replay protection, earliest miss, latest answer, atomic D1 batch |
| private push tables, RPC, Edge Function, cron | scoped subscription/badge API and scheduler with lease/revalidation/retry, existing payload, VAPID/AES-GCM; disabled while staging |

**Remaining before any live cutover:** independent security review (OAuth/session/CSRF, admin and push cryptography/provider interoperability), private staging Access and real consenting OAuth sign-in, protected user snapshot + change journal validation and reconciliation, final authorization for source write fence and migration, rollback/reverse-sync rehearsal, authorized production Google callback/credential provisioning, then functional mobile/desktop acceptance with pre-existing account IDs and no competing senders. Old frontend sessions may need to sign in again; preserve their offline browser caches by preserving user UUIDs. Never promise zero downtime or seamless sessions until actual migration/rollback rehearsal demonstrates it. Do not remove Supabase or old Vercel/Pages fallback until the rollback period and data reconciliation pass.

References: [D1 transactional batch](https://developers.cloudflare.com/d1/worker-api/d1-database/), [D1 bind limits and JSON](https://developers.cloudflare.com/d1/worker-api/prepared-statements/), [Google OIDC verification](https://developers.google.com/identity/openid-connect/openid-connect), [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/binding/), [protect Workers with Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/).
