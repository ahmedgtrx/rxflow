-- REVIEW ONLY. Do not execute unless rollback is authorized and data authority
-- is safe. If D1 has accepted any writes, reverse reconciliation must complete
-- while both fronts are fenced first. This file removes ONLY our fence.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
DO $$
DECLARE f oid := to_regprocedure('private.rxflow_cutover_write_fence_v1()');
BEGIN
  IF f IS NULL THEN RAISE EXCEPTION 'Fence absent; inspect state'; END IF;
  -- postgres does not own managed auth tables. Drop the function it owns
  -- CASCADE only after proving the exact dependent object set is ours.
  IF (SELECT count(*) FROM pg_depend WHERE refclassid='pg_proc'::regclass AND refobjid=f) <> 25
     OR (SELECT count(*) FROM pg_depend d JOIN pg_trigger t ON d.classid='pg_trigger'::regclass AND t.oid=d.objid
        JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE d.refclassid='pg_proc'::regclass AND d.refobjid=f AND t.tgfoid=f
          AND ((n.nspname IN ('public','private','rx_push') AND t.tgname='rxflow_cutover_write_fence_v1'
                AND (n.nspname||'.'||c.relname) IN (
                  'public.profiles','public.site_admins','public.assignment_progress','public.assignments','public.exam_schedule',
                  'public.lecture_progress','public.mcq_answers','public.mcq_miss_receipts','public.news_imports','public.news_items',
                  'public.news_progress','public.news_topics','public.news_topics_links_backup','public.news_topics_telegram_backup_20261220',
                  'public.topic_progress','private.news_edits','rx_push.config','rx_push.devices','rx_push.batches','rx_push.sources','rx_push.jobs'))
            OR (n.nspname='auth' AND c.relname IN ('users','identities')
                AND t.tgname IN ('rxflow_cutover_write_fence_v1','rxflow_cutover_identity_update_v1')))) <> 25 THEN
    RAISE EXCEPTION 'Fence dependency drift; do not cascade';
  END IF;
END $$;
DROP FUNCTION private.rxflow_cutover_write_fence_v1() CASCADE;
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM pg_trigger WHERE tgname IN ('rxflow_cutover_write_fence_v1','rxflow_cutover_identity_update_v1')) THEN
    RAISE EXCEPTION 'Fence removal incomplete; rollback';
  END IF;
END $$;
COMMIT;
-- Do not resume source push yet. Restore original grants/scheduler separately
-- only after source is sole write authority and new D1 sender stopped.
