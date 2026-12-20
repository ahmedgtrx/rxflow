-- RxFlow: an admin can be limited to the semesters they help with.
--
-- Run after news-admin.sql and updates.sql. Safe to run again.
--
-- Until now the allowlist meant "this account may edit news in every
-- semester". Each row now carries the semesters it may edit: null means every
-- semester (the owner and the admins who were already on the list), an array
-- lists the only semesters that account may touch.

begin;

-- 1. The scope column. Null = every semester.
alter table public.site_admins add column if not exists semesters text[]
  check (semesters is null
         or semesters <@ array['101','102','201','202','301','302','401','402','501','502']::text[]);

-- 2. Who may edit one semester's content. The owner always may; everyone else
--    only inside the semesters on their row. Security definer for the same
--    reason as before: the policies must not re-enter site_admins' own rules.
create or replace function public.is_semester_admin(p_semester text)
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
         and (a.semesters is null or p_semester = any (a.semesters))
    )
  end;
$$;

revoke all on function public.is_semester_admin(text) from public;
grant execute on function public.is_semester_admin(text) to anon, authenticated;

-- 3. The content rules ask about the row's own semester instead of "admin
--    anywhere". A 401 admin can no longer write a 402 row.
drop policy if exists "admins write news topics" on public.news_topics;
create policy "admins write news topics" on public.news_topics
  for all to authenticated
  using ((select public.is_semester_admin(semester)))
  with check ((select public.is_semester_admin(semester)));

drop policy if exists "admins write news items" on public.news_items;
create policy "admins write news items" on public.news_items
  for all to authenticated
  using ((select public.is_semester_admin(semester)))
  with check ((select public.is_semester_admin(semester)));

drop policy if exists "Admins manage assignments" on public.assignments;
create policy "Admins manage assignments" on public.assignments
  for all to authenticated
  using ((select public.is_semester_admin(semester)))
  with check ((select public.is_semester_admin(semester)));

drop policy if exists "admins import" on public.news_imports;
create policy "admins import" on public.news_imports for insert to authenticated
  with check ((select public.is_semester_admin(semester)));

-- 4. The import function checks the semester it imports into, not "admin",
--    and carries every column an admin can set, telegram_sheet_url included.
create or replace function public.seed_news(p_semester text, p_topics jsonb, p_items jsonb)
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  if not public.is_semester_admin(p_semester) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  insert into public.news_imports (semester) values (p_semester) on conflict do nothing;
  if not found then return; end if;

  insert into public.news_topics
    (id, semester, kind, subject_id, lecture_id, title, note, sheet_url, sheet_label, audio_url, telegram_url, telegram_sheet_url, position, exam_scope)
    select id, p_semester, kind, subject_id, nullif(lecture_id, id), title, note, sheet_url,
           sheet_label, audio_url, telegram_url, telegram_sheet_url, position, exam_scope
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

-- 5. is_site_admin() answered "an admin somewhere", which is exactly what let a
--    401 admin edit 402. Nothing calls it any more; the four policies above and
--    seed_news were its only users.
drop function if exists public.is_site_admin();

-- 6. The list. The admins already on it keep every semester (null); the owner
--    is never limited. harhashm43@gmail.com helps with 401 only.
update public.site_admins set semesters = null
 where email = public.rx_owner_email() and semesters is not null;

insert into public.site_admins (email, semesters, added_by)
values ('harhashm43@gmail.com', array['401'], 'owner')
on conflict (email) do update set semesters = excluded.semesters;

notify pgrst, 'reload schema';
commit;
