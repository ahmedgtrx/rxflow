-- The public schema as it stood before supabase/mcq-answers.sql, captured in
-- supabase/snapshots/2026-12-25-before-mcq-answers.txt.
--
-- The change adds one table (public.mcq_answers), one index and its four
-- policies, and alters nothing that already existed. This is the whole of what
-- could move: every table in the public schema, its RLS state and its policies.
--
-- Run in the Supabase SQL editor (read only):
select string_agg(
         t.tablename
         || ' | rls=' || t.rowsecurity
         || ' | policies=' || (select count(*) from pg_policies p
                                where p.schemaname = 'public' and p.tablename = t.tablename)
         || ' | ' || coalesce((select string_agg(p.policyname || '[' || p.cmd || ']', ', ' order by p.policyname)
                                from pg_policies p
                               where p.schemaname = 'public' and p.tablename = t.tablename), 'none'),
         E'\n' order by t.tablename) as public_schema
from pg_tables t
where t.schemaname = 'public';
