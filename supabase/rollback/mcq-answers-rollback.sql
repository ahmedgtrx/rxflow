-- Reverse supabase/mcq-answers.sql.
--
-- The table is new, so dropping it returns the database to the state recorded in
-- supabase/snapshots/2026-12-25-before-mcq-answers.txt. Nothing else in the
-- public schema was touched by that file: no existing table, column, function or
-- policy was altered.
--
-- Dropping the table removes every stored answer. The practice screen keeps
-- working: js/practice/wrong-answers.js falls back to the browser's own copy,
-- and the answers already on each device stay there.

begin;

drop index if exists public.mcq_answers_wrong_idx;
drop table if exists public.mcq_answers;

notify pgrst, 'reload schema';

commit;
