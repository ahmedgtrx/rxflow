-- Read-only snapshot projection; RUN ONLY AFTER EXPLICIT LIVE-DATA AUTHORIZATION.
-- Do not execute via tools that display query results or persist conversation logs.
-- Use an operator-controlled encrypted offline destination and a consistent snapshot.
-- One SELECT gives statement-level snapshot consistency. This is not CDC; preserve
-- transaction-committed delta during subsequent migration. No managed tokens or keys.
-- Never display this result. It contains private application rows and push subscriptions.
WITH google AS (
 SELECT user_id, provider_id, identity_data->>'sub' AS subject,
        identity_data->>'email' AS google_email,
        identity_data->>'email_verified' AS verified
 FROM auth.identities WHERE provider='google'
), mapped AS (
 SELECT u.id,g.provider_id AS google_sub,u.email,
   u.raw_user_meta_data->>'full_name' AS full_name,
   u.raw_user_meta_data->>'avatar_url' AS avatar_url,
   to_char(u.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at,
   g.subject,g.google_email,g.verified
 FROM auth.users u JOIN google g ON g.user_id=u.id
), admins AS (
 SELECT m.id AS user_id,a.added_by,
   to_char(a.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at,
   a.semesters
 FROM public.site_admins a JOIN mapped m ON lower(m.email)=a.email
), owner_rows AS (
 SELECT id FROM mapped WHERE lower(email)=public.rx_owner_email()
)
SELECT jsonb_build_object(
  'version',1,
  'snapshot_at',to_char(transaction_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'owner_user_id',(SELECT CASE WHEN count(*)=1 THEN min(id::text) END FROM owner_rows),
  'diagnostics',jsonb_build_object(
    'users',(SELECT count(*) FROM auth.users),
    'google_identities',(SELECT count(*) FROM google),
    'mapped_users',(SELECT count(DISTINCT id) FROM mapped),
    'sub_mismatch',(SELECT count(*) FROM google WHERE provider_id IS NULL OR subject IS NULL OR provider_id<>subject),
    'unverified_google_email',(SELECT count(*) FROM google WHERE verified IS DISTINCT FROM 'true'),
    'admins',(SELECT count(*) FROM public.site_admins),
    'unresolved_admins',(SELECT count(*) FROM public.site_admins a WHERE (SELECT count(*) FROM mapped m WHERE lower(m.email)=a.email)<>1),
    'owner_matches',(SELECT count(*) FROM owner_rows),
    'admin_email_mismatch',(SELECT count(*) FROM public.site_admins a JOIN mapped m ON lower(m.email)=a.email WHERE lower(m.google_email) IS DISTINCT FROM a.email)
  ),
  'tables',jsonb_build_object(
    'users',(SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (SELECT id,google_sub,email,full_name,avatar_url,created_at FROM mapped) x),
    'site_admins',(SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (SELECT user_id,added_by,created_at,semesters FROM admins) x),
    'profiles', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT id, full_name, avatar_url, semester, to_char(migrated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS migrated_at, to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at, to_char(updated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS updated_at FROM public.profiles
    ) x),
    'lecture_progress', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT user_id, lecture_id, semester, to_char(completed_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS completed_at FROM public.lecture_progress
    ) x),
    'assignment_progress', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT user_id, assignment_id, semester, to_char(completed_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS completed_at FROM public.assignment_progress
    ) x),
    'news_progress', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT user_id, news_id, semester, to_char(completed_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS completed_at FROM public.news_progress
    ) x),
    'topic_progress', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT user_id, topic_id, semester, to_char(completed_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS completed_at FROM public.topic_progress
    ) x),
    'news_topics', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT id, semester, kind, subject_id, lecture_id, title, note, sheet_url, sheet_label, audio_url, telegram_url, position, hidden, to_char(updated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS updated_at, updated_by, exam_scope, branch, telegram_sheet_url, status, to_char(lecture_date,'YYYY-MM-DD') AS lecture_date, links FROM public.news_topics
    ) x),
    'news_items', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT id, semester, title, body, link_url, link_label, position, hidden, to_char(updated_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS updated_at, updated_by, subject_ids FROM public.news_items
    ) x),
    'news_imports', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT semester, to_char(imported_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS imported_at FROM public.news_imports
    ) x),
    'assignments', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT id, semester, title, to_char(due_date,'YYYY-MM-DD') AS due_date, subject_id, description, link_url, hidden FROM public.assignments
    ) x),
    'exam_schedule', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT id, semester, subject_id, exam_type, to_char(exam_date,'YYYY-MM-DD') AS exam_date FROM public.exam_schedule
    ) x),
    'mcq_answers', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT user_id, question_key, semester, set_key, set_name, last_correct, wrong_count, to_char(first_wrong_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS first_wrong_at, to_char(last_answered_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS last_answered_at, to_char(mastered_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS mastered_at FROM public.mcq_answers
    ) x),
    'mcq_miss_receipts', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT user_id, miss_id FROM public.mcq_miss_receipts
    ) x),
    'news_edits', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT entity, entry_id, to_char(edited_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS edited_at, editor FROM private.news_edits
    ) x),
    'push_config', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT singleton, public_key FROM rx_push.config
    ) x),
    'push_devices', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT id, owner_id, endpoint, keys, prefs, to_char(registered AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS registered FROM rx_push.devices
    ) x),
    'push_batches', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT id, semester, category, subject, to_char(created AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created, to_char(ready AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS ready, expanded FROM rx_push.batches
    ) x),
    'push_sources', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT entity, source_id, batch, to_char(added_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS added_at FROM rx_push.sources
    ) x),
    'push_jobs', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT batch, device, to_char(due AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS due, attempts, lease FROM rx_push.jobs
    ) x)
  ),
  'archives',jsonb_build_object(
    'news_topics_links_backup', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT id, semester, sheet_url, sheet_label, audio_url, telegram_sheet_url, telegram_url, to_char(snapshot_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS snapshot_at FROM public.news_topics_links_backup
    ) x),
    'news_topics_telegram_backup_20261220', (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
      SELECT id, telegram_sheet_url, telegram_url FROM public.news_topics_telegram_backup_20261220
    ) x)
  )
) AS snapshot;

