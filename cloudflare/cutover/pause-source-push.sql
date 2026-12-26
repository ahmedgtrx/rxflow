-- REVIEW ONLY. Do not execute until explicit final cutover approval.
-- Source baseline observed: cron job #1 rxflow-web-push, * * * * *, active;
-- claim_push(text) EXECUTE explicitly granted only postgres and service_role
-- (grantor postgres, no grant option); finish_push unchanged. Never read or
-- copy cron command, Vault secrets, HMAC, VAPID or endpoint values.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
DO $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM cron.job WHERE jobid=1 AND jobname='rxflow-web-push' AND schedule='* * * * *' AND active) THEN
    RAISE EXCEPTION 'Push baseline changed; re-inspect before pausing';
  END IF;
  IF NOT has_function_privilege('service_role','public.claim_push(text)','EXECUTE')
     OR has_function_privilege('authenticated','public.claim_push(text)','EXECUTE')
     OR has_function_privilege('anon','public.claim_push(text)','EXECUTE')
     OR NOT has_function_privilege('service_role','public.finish_push(jsonb)','EXECUTE') THEN
    RAISE EXCEPTION 'Push function grants changed; re-inspect before pausing';
  END IF;
END $$;
SELECT cron.alter_job(1, active := false);
REVOKE EXECUTE ON FUNCTION public.claim_push(text) FROM service_role;
DO $$ BEGIN
  IF has_function_privilege('service_role','public.claim_push(text)','EXECUTE') THEN
    RAISE EXCEPTION 'Claim permission still effective; rollback pause';
  END IF;
END $$;
COMMIT;
-- Wait for pre-pause in-flight finish calls. Do not install write fence yet.
-- Allow at least 2 minutes after last claim grant revocation; verify no leases
-- or in-flight/queued old calls. Preserve unleased retries/unexpanded batches.
