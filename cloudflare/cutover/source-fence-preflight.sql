-- Read-only metadata fingerprint. No record values, tokens, Vault secrets,
-- cron command bodies, identity subjects, or private email addresses returned.
-- Save before pause; compare after rollback (cron and claim grant restored).
WITH relations AS (
  SELECT c.oid,n.nspname AS schema,c.relname AS name,c.relrowsecurity,c.relforcerowsecurity,c.relacl::text acl
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
   WHERE (n.nspname IN ('public','private','rx_push') AND c.relkind='r')
      OR (n.nspname='auth' AND c.relname IN ('users','identities'))
), routines AS (
  SELECT p.oid,n.nspname AS schema,p.proname,pg_get_function_identity_arguments(p.oid) args,p.proacl::text acl,
    p.prosecdef,p.provolatile,pg_get_functiondef(p.oid) definition
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname IN ('public','private','rx_push') AND p.prokind='f'
    AND p.proname<>'rxflow_cutover_write_fence_v1'
), policies AS (
  SELECT schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check
  FROM pg_policies WHERE schemaname IN ('public','private','rx_push')
  OR (schemaname='auth' AND tablename IN ('users','identities'))
), triggers AS (
  SELECT r.schema,r.name,t.tgname,t.tgenabled,pg_get_triggerdef(t.oid) definition
    FROM pg_trigger t JOIN relations r ON r.oid=t.tgrelid WHERE NOT t.tgisinternal
      AND t.tgname NOT IN ('rxflow_cutover_write_fence_v1','rxflow_cutover_identity_update_v1')
)
SELECT jsonb_build_object(
  'relation_count',(SELECT count(*) FROM relations),
  'relation_acl_hash',(SELECT md5(COALESCE(jsonb_agg(jsonb_build_array(schema,name,relrowsecurity,relforcerowsecurity,acl) ORDER BY schema,name)::text,'[]')) FROM relations),
  'policy_count',(SELECT count(*) FROM policies),
  'policy_hash',(SELECT md5(COALESCE(jsonb_agg(to_jsonb(policies) ORDER BY schemaname,tablename,policyname)::text,'[]')) FROM policies),
  'routine_count',(SELECT count(*) FROM routines),
  'routine_definition_hash',(SELECT md5(COALESCE(jsonb_agg(jsonb_build_array(schema,proname,args,prosecdef,provolatile,definition) ORDER BY schema,proname,args)::text,'[]')) FROM routines),
  'routine_acl_hash',(SELECT md5(COALESCE(jsonb_agg(jsonb_build_array(schema,proname,args,acl) ORDER BY schema,proname,args)::text,'[]')) FROM routines),
  'original_trigger_count',(SELECT count(*) FROM triggers),
  'original_trigger_hash',(SELECT md5(COALESCE(jsonb_agg(to_jsonb(triggers) ORDER BY schema,name,tgname)::text,'[]')) FROM triggers),
  'fence_trigger_count',(SELECT count(*) FROM pg_trigger WHERE tgname IN ('rxflow_cutover_write_fence_v1','rxflow_cutover_identity_update_v1')),
  'cron',(SELECT jsonb_build_object('jobid',jobid,'name',jobname,'schedule',schedule,'active',active,'command_hash',md5(command)) FROM cron.job WHERE jobid=1),
  'claim_service_execute',has_function_privilege('service_role','public.claim_push(text)','EXECUTE'),
  'finish_service_execute',has_function_privilege('service_role','public.finish_push(jsonb)','EXECUTE'),
  'jobs',(SELECT count(*) FROM rx_push.jobs),
  'leases',(SELECT count(*) FROM rx_push.jobs WHERE lease IS NOT NULL),
  'unexpanded_batches',(SELECT count(*) FROM rx_push.batches WHERE NOT expanded),
  'cron_active_runs',(SELECT count(*) FROM cron.job_run_details WHERE jobid=1 AND status IN ('running','starting')),
  'queued_send_http',(SELECT count(*) FROM net.http_request_queue WHERE url LIKE '%/functions/v1/send-push'),
  'nonexpired_session_records',(SELECT count(*) FROM auth.sessions WHERE not_after IS NULL OR not_after>now())
) AS preflight;
