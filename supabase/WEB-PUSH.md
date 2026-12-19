# RxFlow Web Push

## Local verification

Run `node --test supabase/tests/push.test.mjs` from the repo root. This uses fake responses only. Run `deno lint supabase/functions/send-push` for the worker. For a dependency-enabled check, run `deno check index.ts` inside the function folder. Resolve and review the dependency lockfile before release.

Use a disposable local Supabase database with the existing RxFlow schema, including news-admin, admin-semester-scope and owner-only-semester. Apply `migrations/20261219222641_web_push.sql` once, then run `tests/push.sql` as postgres with assertions enabled. The test assumes empty push tables and rolls back. It simulates PostgREST paths. Before launch also confirm a real authenticated local admin upsert via the app creates a batch with the scheduler off, while a second upsert of the same ID does not. Confirm an actual seed import does not queue anything.

## Activation by an authorized operator

1. Apply the migration after the existing SQL files. Keep `rx_push` outside the exposed Data API schemas. Review database advisors. The public key RPC returns null and inserts create no queue entries while the config table is empty.
2. Generate one durable VAPID pair using a trusted Web Push key generator and store a secure backup. Use unpadded base64url keys. Generate a separate random 32-byte scheduler token encoded as hex. In Supabase Edge Function secrets set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (a monitored mailto address) and `PUSH_CRON_TOKEN`. The function also uses the platform's SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. Never put private credentials in browser code, source control or SQL migrations.
3. Deploy `functions/send-push` as `send-push` with gateway JWT verification disabled for this function only. It authenticates POST requests using a timestamp and HMAC signature valid for 60 seconds. Enable Cron, pg_net, pgcrypto and Vault. In the Vault dashboard store `push_project_url` as the trusted HTTPS Supabase project URL without a trailing slash, and `push_cron_token` with the same token. Restrict access to decrypted Vault secrets and pg_net request data to trusted operators. Apply `push-schedule.sql` once.
4. Enable opt-in by running `insert into rx_push.config(public_key) values ('REPLACE_WITH_PUBLIC_VAPID_KEY');` with the matching **public** key. Check cron history, HTTP responses and aggregate worker logs. A worker invocation before this step returns an error by design. Verify on consenting test devices before rollout. Test permission denial, switching semesters, account logout, opt-out and links on Android and an installed iPhone PWA.

## Behavior and limits

- An endpoint is bound to one authenticated user and key pair. Each account can register up to 20 devices. On account change remove the old binding before signing out and unsubscribe in the browser. If the old session is unavailable, unsubscribe locally and obtain a fresh subscription on the next explicit opt-in. The server refuses to overwrite a different user's binding. Browser sign-out alone cannot cancel a subscription.
- Only direct inserts at /news_topics and /news_items qualify. Multi-subject news links to the first subject once. Untagged topics open the semester Library topics section. A topic group closes after 45 seconds of quiet or three minutes total. Devices registered after the first event in a group skip it.
- The worker selects matching profiles at fan-out and rechecks semester, preferences and visible rows on each lease. A switch after a send begins cannot recall an in-flight message. Up to 200 jobs run per minute under normal conditions. Jobs have two-minute leases and five attempts. The next minute's run removes batches older than 24 hours. Delivery is at least once on worker failure between provider acceptance and acknowledgement. Stable notification tags help collapse repeats. HTTP 404/410 removes the device. Repeated invalid results warrant checking provider URLs, keys and signing compatibility.
- To pause scheduling use `select cron.unschedule('rxflow-web-push');`. Unsent batches can resume within 24 hours. Avoid rotating VAPID keys without planning browser re-enrollment.

See [Supabase scheduling and Vault](https://supabase.com/docs/guides/functions/schedule-functions) and [web-push request generation](https://github.com/web-push-libs/web-push).
