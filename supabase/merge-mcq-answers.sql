-- Apply after mcq-answers.sql and before deploying the new practice client.
-- A miss gets one receipt even when two tabs retry the same offline answer.
begin;

create table if not exists public.mcq_miss_receipts (
  user_id uuid not null references auth.users(id) on delete cascade,
  miss_id uuid not null,
  primary key (user_id, miss_id)
);
alter table public.mcq_miss_receipts enable row level security;
revoke all on public.mcq_miss_receipts from public, anon, authenticated;
grant select, insert on public.mcq_miss_receipts to authenticated;
drop policy if exists "own miss receipts" on public.mcq_miss_receipts;
create policy "own miss receipts" on public.mcq_miss_receipts
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Older cached clients still send entire rows. Never let a stale snapshot
-- lower the count, erase the first miss or replace a more recent answer.
create or replace function public.preserve_mcq_history()
returns trigger language plpgsql set search_path = '' as $$
declare
  misses integer := greatest(old.wrong_count, new.wrong_count);
  first_miss timestamptz := least(old.first_wrong_at, new.first_wrong_at);
begin
  if old.last_answered_at > new.last_answered_at then
    new := old;
  end if;
  new.wrong_count := misses;
  new.first_wrong_at := first_miss;
  return new;
end;
$$;
drop trigger if exists preserve_mcq_history on public.mcq_answers;
create trigger preserve_mcq_history before update on public.mcq_answers
  for each row execute function public.preserve_mcq_history();

create or replace function public.merge_mcq_answer(answer jsonb, miss_ids uuid[])
returns public.mcq_answers language plpgsql security invoker set search_path = '' as $$
declare
  incoming public.mcq_answers;
  saved public.mcq_answers;
  added integer;
begin
  incoming := jsonb_populate_record(null::public.mcq_answers, answer);
  if incoming.user_id is distinct from auth.uid() or auth.uid() is null then
    raise exception 'Answer account mismatch' using errcode = '42501';
  end if;

  insert into public.mcq_miss_receipts (user_id, miss_id)
    select incoming.user_id, id from unnest(miss_ids) as misses(id) order by id
    on conflict do nothing;
  get diagnostics added = row_count;

  -- The local total also covers historical answers saved before receipts.
  insert into public.mcq_answers as current_row
    (user_id, question_key, semester, set_key, set_name, last_correct,
     wrong_count, first_wrong_at, last_answered_at, mastered_at)
  values (incoming.user_id, incoming.question_key, incoming.semester,
    incoming.set_key, incoming.set_name, incoming.last_correct,
    greatest(incoming.wrong_count, added), incoming.first_wrong_at,
    incoming.last_answered_at, incoming.mastered_at)
  on conflict (user_id, question_key) do update set
    semester = excluded.semester, set_key = excluded.set_key, set_name = excluded.set_name,
    last_correct = excluded.last_correct, mastered_at = excluded.mastered_at,
    last_answered_at = excluded.last_answered_at, first_wrong_at = excluded.first_wrong_at,
    wrong_count = greatest(current_row.wrong_count + added, excluded.wrong_count)
  returning * into saved;
  return saved;
end;
$$;
revoke all on function public.merge_mcq_answer(jsonb, uuid[]) from public, anon;
grant execute on function public.merge_mcq_answer(jsonb, uuid[]) to authenticated;
notify pgrst, 'reload schema';
commit;
