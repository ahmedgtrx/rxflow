-- REVIEW ONLY. Rollback path if source is sole write authority and D1 sender
-- is stopped. Always verify original cron/ACL snapshot before proceeding.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $$ BEGIN
  IF NOT EXISTS(SELECT 1 FROM cron.job WHERE jobid=1 AND jobname='rxflow-web-push' AND schedule='* * * * *' AND NOT active)
      OR has_function_privilege('service_role','public.claim_push(text)','EXECUTE')
      OR NOT has_function_privilege('service_role','public.finish_push(jsonb)','EXECUTE')
      OR to_regprocedure('private.rxflow_cutover_write_fence_v1()') IS NOT NULL THEN
    RAISE EXCEPTION 'Rollback push baseline changed or fence still active';
  END IF;
END $$;
GRANT EXECUTE ON FUNCTION public.claim_push(text) TO service_role;
SELECT cron.alter_job(1, active:=true);
COMMIT;
