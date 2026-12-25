-- The wrong-answers bank: one row per student and question, holding the last
-- result, how many times they have missed it, and when they last answered.
-- A question answered right is marked mastered (mastered_at set, last_correct
-- true) rather than deleted, so the history survives and the row leaves the
-- Wrong answers set.
--
-- Run once in the Supabase SQL editor. Safe to run again: the table, the index
-- and every policy are created only when they are missing.
--
-- Before this file: supabase/snapshots/2026-12-25-before-mcq-answers.txt holds
-- the public schema as it was; nothing existing is altered here. The change is
-- one new table, one index and its four policies.
-- To undo: supabase/rollback/mcq-answers-rollback.sql.
--
-- Applied to the rxflow project on 2026-12-25 17:04 EET. After it, the schema
-- read back as: mcq_answers | rls=true | policies=4 | delete own answers
-- [DELETE], read own answers [SELECT], save own answers [INSERT], update own
-- answers [UPDATE] (supabase/snapshots/2026-12-25-after-mcq-answers.txt).
begin;

create table if not exists public.mcq_answers (
  user_id uuid not null references auth.users (id) on delete cascade,
  question_key text not null,
  semester text not null default '',
  set_key text not null default '',
  set_name text not null default '',
  last_correct boolean not null default false,
  wrong_count int not null default 0,
  first_wrong_at timestamptz,
  last_answered_at timestamptz not null default now(),
  mastered_at timestamptz,
  primary key (user_id, question_key)
);

-- The Wrong answers set reads "this student's unmastered rows, newest first".
create index if not exists mcq_answers_wrong_idx
  on public.mcq_answers (user_id, last_correct, last_answered_at desc);

alter table public.mcq_answers enable row level security;
revoke all on public.mcq_answers from public, anon, authenticated;
grant select, insert, update, delete on public.mcq_answers to authenticated;

drop policy if exists "read own answers" on public.mcq_answers;
create policy "read own answers" on public.mcq_answers
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "save own answers" on public.mcq_answers;
create policy "save own answers" on public.mcq_answers
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "update own answers" on public.mcq_answers;
create policy "update own answers" on public.mcq_answers
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "delete own answers" on public.mcq_answers;
create policy "delete own answers" on public.mcq_answers
  for delete to authenticated using ((select auth.uid()) = user_id);

notify pgrst, 'reload schema';
commit;

-- Check after running:
--   select count(*) from public.mcq_answers;                            -- 0
--   select relrowsecurity from pg_class where relname = 'mcq_answers';  -- true
--   select policyname, cmd from pg_policies
--    where schemaname = 'public' and tablename = 'mcq_answers';         -- 4 rows
--   anon must be refused:
--   curl -s -o /dev/null -w '%{http_code}' \
--     "https://sfqdacmxhaiokoberqoz.supabase.co/rest/v1/mcq_answers?select=user_id" \
--     -H "apikey: <publishable key>"                                -- 401
