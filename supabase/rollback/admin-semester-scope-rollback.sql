-- Undo supabase/admin-semester-scope.sql.
--
-- Puts the allowlist back to "an admin may edit every semester", removes the
-- semester column and the 401-only row. Run it in the Supabase SQL editor.
-- Safe to run again.

begin;

-- 1. The rules go back to is_site_admin(), so that function has to exist again
--    before the policies can point at it.
create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when auth.uid() is null then false
    when lower(coalesce(auth.jwt() ->> 'email', '')) = public.rx_owner_email() then true
    else exists (
      select 1
        from public.site_admins a
       where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  end;
$$;

revoke all on function public.is_site_admin() from public;
grant execute on function public.is_site_admin() to anon, authenticated;

drop policy if exists "admins write news topics" on public.news_topics;
create policy "admins write news topics" on public.news_topics
  for all to authenticated using ((select public.is_site_admin())) with check ((select public.is_site_admin()));

drop policy if exists "admins write news items" on public.news_items;
create policy "admins write news items" on public.news_items
  for all to authenticated using ((select public.is_site_admin())) with check ((select public.is_site_admin()));

drop policy if exists "Admins manage assignments" on public.assignments;
create policy "Admins manage assignments" on public.assignments
  for all to authenticated using ((select public.is_site_admin())) with check ((select public.is_site_admin()));

drop policy if exists "admins import" on public.news_imports;
create policy "admins import" on public.news_imports for insert to authenticated
  with check ((select public.is_site_admin()));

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

-- 2. The scope itself.
drop function if exists public.is_semester_admin(text);
alter table public.site_admins drop column if exists semesters;
delete from public.site_admins where email = 'harhashm43@gmail.com';

notify pgrst, 'reload schema';
commit;
