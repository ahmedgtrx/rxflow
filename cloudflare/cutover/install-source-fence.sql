-- REVIEW ONLY. Execute as source postgres ONLY after final cutover approval,
-- confirmed old scheduler/claim paused, and in-flight leases drained.
-- Single transaction: SHARE ROW EXCLUSIVE fences wait for current writers,
-- but ordinary SELECT remains allowed. Lock timeout aborts the whole fence.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
DO $$
BEGIN
  IF current_user <> 'postgres' OR to_regprocedure('private.rxflow_cutover_write_fence_v1()') IS NOT NULL
     OR EXISTS(SELECT 1 FROM pg_trigger WHERE tgname IN ('rxflow_cutover_write_fence_v1','rxflow_cutover_identity_update_v1')) THEN
    RAISE EXCEPTION 'Unexpected fence state; do not proceed';
  END IF;
  IF EXISTS(SELECT 1 FROM cron.job WHERE jobid=1 AND active)
     OR has_function_privilege('service_role','public.claim_push(text)','EXECUTE')
     OR EXISTS(SELECT 1 FROM rx_push.jobs WHERE lease IS NOT NULL) THEN
    RAISE EXCEPTION 'Old push sender not drained; do not proceed';
  END IF;
END $$;

LOCK TABLE auth.users, auth.identities,
  public.profiles, public.site_admins,
  public.assignment_progress, public.assignments, public.exam_schedule,
  public.lecture_progress, public.mcq_answers, public.mcq_miss_receipts,
  public.news_imports, public.news_items, public.news_progress, public.news_topics,
  public.news_topics_links_backup, public.news_topics_telegram_backup_20261220,
  public.topic_progress, private.news_edits,
  rx_push.config, rx_push.devices, rx_push.batches, rx_push.sources, rx_push.jobs
IN SHARE ROW EXCLUSIVE MODE;

-- This function does not read data, elevate privileges, or allow a bypass.
-- Statement-level failure, even for a zero-row DELETE, is important: old
-- clients must not mistake a silently filtered RLS mutation for success.
CREATE FUNCTION private.rxflow_cutover_write_fence_v1() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
  RAISE EXCEPTION USING ERRCODE='55000', MESSAGE='RxFlow is migrating; writes temporarily paused. Retry after refreshing.';
END $$;
REVOKE ALL ON FUNCTION private.rxflow_cutover_write_fence_v1() FROM PUBLIC, anon, authenticated, service_role;

DO $$
DECLARE t regclass;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'public.profiles'::regclass,'public.site_admins'::regclass,
    'public.assignment_progress'::regclass,'public.assignments'::regclass,'public.exam_schedule'::regclass,
    'public.lecture_progress'::regclass,'public.mcq_answers'::regclass,'public.mcq_miss_receipts'::regclass,
    'public.news_imports'::regclass,'public.news_items'::regclass,'public.news_progress'::regclass,'public.news_topics'::regclass,
    'public.news_topics_links_backup'::regclass,'public.news_topics_telegram_backup_20261220'::regclass,
    'public.topic_progress'::regclass,'private.news_edits'::regclass,
    'rx_push.config'::regclass,'rx_push.devices'::regclass,'rx_push.batches'::regclass,'rx_push.sources'::regclass,'rx_push.jobs'::regclass
  ] LOOP
    EXECUTE format('CREATE TRIGGER rxflow_cutover_write_fence_v1 BEFORE INSERT OR UPDATE OR DELETE OR TRUNCATE ON %s FOR EACH STATEMENT EXECUTE FUNCTION private.rxflow_cutover_write_fence_v1()',t);
  END LOOP;
END $$;

-- Managed auth: new registration/identity links/deletes blocked. Allow normal
-- session/token writes and auth bookkeeping updates which do not change the
-- actual exported identity. The profile-creation trigger is also fenced.
CREATE TRIGGER rxflow_cutover_write_fence_v1 BEFORE INSERT OR DELETE OR TRUNCATE ON auth.users
FOR EACH STATEMENT EXECUTE FUNCTION private.rxflow_cutover_write_fence_v1();
CREATE TRIGGER rxflow_cutover_identity_update_v1 BEFORE UPDATE ON auth.users
FOR EACH ROW WHEN (OLD.id IS DISTINCT FROM NEW.id OR OLD.email IS DISTINCT FROM NEW.email
  OR OLD.raw_user_meta_data IS DISTINCT FROM NEW.raw_user_meta_data
  OR OLD.raw_app_meta_data IS DISTINCT FROM NEW.raw_app_meta_data
  OR OLD.created_at IS DISTINCT FROM NEW.created_at)
EXECUTE FUNCTION private.rxflow_cutover_write_fence_v1();
CREATE TRIGGER rxflow_cutover_write_fence_v1 BEFORE INSERT OR DELETE OR TRUNCATE ON auth.identities
FOR EACH STATEMENT EXECUTE FUNCTION private.rxflow_cutover_write_fence_v1();
CREATE TRIGGER rxflow_cutover_identity_update_v1 BEFORE UPDATE ON auth.identities
FOR EACH ROW WHEN (OLD.provider_id IS DISTINCT FROM NEW.provider_id OR OLD.user_id IS DISTINCT FROM NEW.user_id
  OR OLD.provider IS DISTINCT FROM NEW.provider OR OLD.identity_data IS DISTINCT FROM NEW.identity_data)
EXECUTE FUNCTION private.rxflow_cutover_write_fence_v1();

DO $$ BEGIN
  IF (SELECT count(*) FROM pg_trigger WHERE tgfoid='private.rxflow_cutover_write_fence_v1()'::regprocedure AND tgenabled='O') <> 25 THEN
    RAISE EXCEPTION 'Expected 25 enabled fence triggers; rollback fence';
  END IF;
END $$;
COMMIT;
-- No role grants, policies, existing triggers, signup settings or sessions changed.
