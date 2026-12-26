// Offline PostgreSQL WASM fixture. Set PGLITE_PATH to installed dist/index.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {PGlite}=await import(process.env.PGLITE_PATH?pathToFileURL(process.env.PGLITE_PATH).href:'@electric-sql/pglite');
const sql=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const sourceTables='public.profiles public.site_admins public.assignment_progress public.assignments public.exam_schedule public.lecture_progress public.mcq_answers public.mcq_miss_receipts public.news_imports public.news_items public.news_progress public.news_topics public.news_topics_links_backup public.news_topics_telegram_backup_20261220 public.topic_progress private.news_edits rx_push.config rx_push.devices rx_push.batches rx_push.sources rx_push.jobs'.split(' ');

test('pause, complete source fence and rollback as non-superuser postgres; managed auth tables have distinct owner',async()=>{
  const db=new PGlite();
  const run=s=>db.exec(s), query=async s=>(await db.query(s)).rows;
  const blocked=async s=>assert.rejects(()=>run(s), e=>e.code==='55000'||/RxFlow is migrating/.test(e.message));
  try {
    await run(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE ROLE supabase_auth_admin; CREATE ROLE rx_migration_operator;
      CREATE SCHEMA auth AUTHORIZATION supabase_auth_admin; CREATE SCHEMA private; CREATE SCHEMA rx_push; CREATE SCHEMA cron;
      CREATE TABLE auth.users(id text PRIMARY KEY,email text,raw_user_meta_data jsonb,raw_app_meta_data jsonb,created_at timestamptz,last_sign_in_at timestamptz);
      CREATE TABLE auth.identities(provider_id text PRIMARY KEY,user_id text,provider text,identity_data jsonb,last_sign_in_at timestamptz);
      CREATE TABLE auth.sessions(id text);
      ALTER TABLE auth.users OWNER TO supabase_auth_admin; ALTER TABLE auth.identities OWNER TO supabase_auth_admin; ALTER TABLE auth.sessions OWNER TO supabase_auth_admin;
      GRANT USAGE ON SCHEMA auth TO rx_migration_operator; GRANT SELECT,UPDATE,TRIGGER ON auth.users,auth.identities TO rx_migration_operator;
      INSERT INTO auth.users VALUES('a','fixture@example.invalid','{}','{}',now(),now()); INSERT INTO auth.identities VALUES('sub-a','a','google','{}',now());
      CREATE TABLE cron.job(jobid bigint,jobname text,schedule text,active boolean); INSERT INTO cron.job VALUES(1,'rxflow-web-push','* * * * *',true);
      CREATE FUNCTION cron.alter_job(job_id bigint, active boolean DEFAULT NULL) RETURNS void LANGUAGE SQL AS $$ UPDATE cron.job SET active=COALESCE($2,cron.job.active) WHERE jobid=$1 $$;
      CREATE FUNCTION public.claim_push(p_key text) RETURNS integer LANGUAGE SQL AS $$ SELECT 1 $$;
      CREATE FUNCTION public.finish_push(p_results jsonb) RETURNS integer LANGUAGE SQL AS $$ SELECT 1 $$;
      REVOKE ALL ON FUNCTION public.claim_push(text),public.finish_push(jsonb) FROM PUBLIC;
      GRANT EXECUTE ON FUNCTION public.claim_push(text),public.finish_push(jsonb) TO service_role;`);
    for(const t of sourceTables) await run(`CREATE TABLE ${t}(id text PRIMARY KEY,lease text); INSERT INTO ${t}(id) VALUES('fixture');`);
    await run(`GRANT USAGE ON SCHEMA public TO authenticated,service_role; GRANT USAGE ON SCHEMA rx_push TO service_role;
      GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE ON ALL TABLES IN SCHEMA public TO authenticated; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA rx_push TO service_role;
      ALTER TABLE public.topic_progress ENABLE ROW LEVEL SECURITY;
      CREATE POLICY fixture_read_write ON public.topic_progress FOR ALL TO authenticated USING (true) WITH CHECK (true);
      CREATE FUNCTION public.fixture_preserved() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;
      CREATE TRIGGER fixture_preserved BEFORE UPDATE ON public.topic_progress FOR EACH ROW EXECUTE FUNCTION public.fixture_preserved();
      ALTER SCHEMA private OWNER TO rx_migration_operator; ALTER SCHEMA rx_push OWNER TO rx_migration_operator; ALTER SCHEMA cron OWNER TO rx_migration_operator;
      GRANT USAGE,CREATE ON SCHEMA public TO rx_migration_operator;
      ALTER TABLE cron.job OWNER TO rx_migration_operator;
      ALTER FUNCTION cron.alter_job(bigint,boolean) OWNER TO rx_migration_operator;
      ALTER FUNCTION public.claim_push(text) OWNER TO rx_migration_operator;
      ALTER FUNCTION public.finish_push(jsonb) OWNER TO rx_migration_operator;`);
    for(const t of sourceTables) await run(`ALTER TABLE ${t} OWNER TO rx_migration_operator`);
    await run('SET ROLE rx_migration_operator');
    assert.equal((await query("SELECT rolsuper FROM pg_roles WHERE rolname=current_user"))[0].rolsuper,false);
    await run(sql('./pause-source-push.sql'));
    assert.equal((await query("SELECT active FROM cron.job WHERE jobid=1"))[0].active,false);
    await run('SET ROLE service_role');
    await assert.rejects(()=>query("SELECT public.claim_push('fixture')"),/permission denied/);
    assert.equal((await query("SELECT public.finish_push('{}') AS n"))[0].n,1);
    await run('SET ROLE rx_migration_operator');
    // The only fixture substitution is the expected operator role name.
    await run(sql('./install-source-fence.sql').replace("current_user <> 'postgres'","current_user <> 'rx_migration_operator'"));
    assert.equal(Number((await query("SELECT count(*) n FROM pg_trigger WHERE tgfoid='private.rxflow_cutover_write_fence_v1()'::regprocedure"))[0].n),25);
    await run('SET ROLE authenticated');
    assert.equal((await query('SELECT id FROM public.topic_progress'))[0].id,'fixture');
    await blocked("INSERT INTO public.topic_progress VALUES('another',NULL)");
    await blocked("UPDATE public.topic_progress SET lease='x' WHERE id='absent'");
    await blocked("DELETE FROM public.topic_progress WHERE id='absent'");
    await blocked('TRUNCATE public.topic_progress');
    await run('SET ROLE service_role'); await blocked("DELETE FROM rx_push.jobs WHERE id='fixture'");
    await run('SET ROLE supabase_auth_admin');
    await run("UPDATE auth.users SET last_sign_in_at=now() WHERE id='a'; INSERT INTO auth.sessions VALUES('refresh');");
    await blocked("INSERT INTO auth.users(id,email) VALUES('new','new@example.invalid')");
    await blocked("UPDATE auth.users SET email='other@example.invalid' WHERE id='a'");
    await blocked("UPDATE auth.identities SET provider_id='new-sub' WHERE provider_id='sub-a'");
    await run("UPDATE auth.identities SET last_sign_in_at=now() WHERE provider_id='sub-a'");
    await run('SET ROLE rx_migration_operator');
    // Distinct managed-auth ownership: direct DROP TRIGGER is not guaranteed.
    await run(sql('./remove-source-fence.sql'));
    assert.equal(Number((await query("SELECT count(*) n FROM pg_trigger WHERE tgname LIKE 'rxflow_cutover_%'"))[0].n),0);
    assert.equal(Number((await query("SELECT count(*) n FROM pg_trigger WHERE tgname='fixture_preserved'"))[0].n),1);
    await run(sql('./resume-source-push.sql'));
    assert.equal((await query('SELECT active FROM cron.job'))[0].active,true);
    await run('SET ROLE authenticated');await run("INSERT INTO public.topic_progress VALUES('after',NULL)");
    await run('SET ROLE supabase_auth_admin');await run("INSERT INTO auth.users(id,email) VALUES('after','after@example.invalid')");
    await run('SET ROLE service_role');assert.equal((await query("SELECT public.claim_push('fixture') AS n"))[0].n,1);
  }finally{await db.close()}
});
