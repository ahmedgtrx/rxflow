-- Apply last, after news-admin.sql and admin-semester-scope.sql.
begin;
set local lock_timeout = '3s';

-- The owner check runs with definer rights. The delete policy itself runs
-- as the caller, so compare against the same signed claim used by that check.
alter policy "owner removes admins" on public.site_admins
  to authenticated
  using ((select public.is_site_owner())
         and email <> lower((select auth.jwt() ->> 'email')));

revoke execute on function public.rx_owner_email(), public.handle_new_user(),
  public.guard_profile_semester() from public, anon, authenticated;
revoke execute on function public.is_site_owner(), public.is_semester_admin(text)
  from public, anon;
grant execute on function public.is_site_owner(), public.is_semester_admin(text)
  to authenticated;

-- Keep published news readable. RLS still filters hidden rows and enforces
-- ownership and semester scope for every signed-in request.
revoke all on table public.profiles, public.lecture_progress,
  public.assignment_progress, public.topic_progress, public.news_progress,
  public.site_admins, public.news_imports, public.news_items,
  public.news_topics, public.assignments from public, anon, authenticated;

grant select on public.news_items, public.news_topics to anon;
grant select, insert, update, delete on public.lecture_progress,
  public.assignment_progress, public.news_items, public.news_topics to authenticated;
grant select, insert, update on public.profiles, public.assignments to authenticated;
grant select, insert, delete on public.news_progress, public.topic_progress,
  public.site_admins to authenticated;
grant select, insert on public.news_imports to authenticated;

notify pgrst, 'reload schema';
commit;
