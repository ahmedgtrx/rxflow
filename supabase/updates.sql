-- Run after news-admin.sql. Existing student progress stays keyed by assignment ID.
-- The seed_news() below is replaced by supabase/admin-semester-scope.sql, which
-- checks the semester instead of "admin anywhere"; run that file after this one.
begin;
create table if not exists public.assignments (
  id text primary key,
  semester text not null,
  title text not null check (length(trim(title)) > 0),
  due_date date not null,
  subject_id text,
  description text,
  link_url text check (link_url like 'https://%'),
  hidden boolean not null default false
);
create index if not exists assignments_deadlines on public.assignments (semester, due_date);
alter table public.assignments enable row level security;
revoke all on public.assignments from public, anon, authenticated;
grant select, insert, update on public.assignments to authenticated;
drop policy if exists "Students read visible assignments" on public.assignments;
create policy "Students read visible assignments" on public.assignments
  for select to authenticated using (not hidden);
drop policy if exists "Admins manage assignments" on public.assignments;
create policy "Admins manage assignments" on public.assignments
  for all to authenticated using ((select public.is_site_admin()))
  with check ((select public.is_site_admin()));

insert into public.assignments (id, semester, title, due_date) values
  ('402-anatomy-worksheet','402','Finish the anatomy worksheet','2026-11-30'),
  ('402-physiology-practice','402','Complete the physiology practice questions','2026-11-30')
on conflict (id) do nothing;

-- Older installations also need the two fields used by the Library editor.
alter table public.news_items add column if not exists subject_ids text[];
alter table public.news_topics add column if not exists exam_scope text
  check (exam_scope in ('midterm', 'final', 'both'));
update public.news_items set subject_ids = array['sur402-1', 'gyna402']
  where id = '402-news-incision' and subject_ids is null;
create or replace function public.seed_news(p_semester text, p_topics jsonb, p_items jsonb)
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  if not public.is_site_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  insert into public.news_imports (semester) values (p_semester) on conflict do nothing;
  if not found then return; end if;

  insert into public.news_topics
    (id, semester, kind, subject_id, lecture_id, title, note, sheet_url, sheet_label, audio_url, telegram_url, position, exam_scope)
    select id, p_semester, kind, subject_id, nullif(lecture_id, id), title, note, sheet_url,
           sheet_label, audio_url, telegram_url, position, exam_scope
      from jsonb_populate_recordset(null::public.news_topics, p_topics)
    on conflict (id) do nothing;
  insert into public.news_items
    (id, semester, title, body, link_url, link_label, position, subject_ids)
    select id, p_semester, title, body, link_url, link_label, position, subject_ids
      from jsonb_populate_recordset(null::public.news_items, p_items)
    on conflict (id) do nothing;
end;
$$;
revoke all on function public.seed_news(text, jsonb, jsonb) from public, anon;
grant execute on function public.seed_news(text, jsonb, jsonb) to authenticated;
commit;
