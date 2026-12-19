-- Run as postgres in a fresh session. Synthetic identities and rows roll back.
begin;
do $$
declare
  uid uuid := gen_random_uuid();
  owner_email text := public.rx_owner_email();
  admin_email text := uid::text || '@example.invalid';
  claims jsonb := jsonb_build_object('sub', uid, 'role', 'authenticated');
begin
  if has_function_privilege('anon','public.rx_owner_email()', 'execute')
     or has_function_privilege('authenticated','public.rx_owner_email()', 'execute')
     or has_table_privilege('anon','public.profiles','select')
     or has_table_privilege('authenticated','public.news_items','truncate') then
    raise exception 'Unexpected browser privileges';
  end if;

  set local role anon;
  perform 1 from public.news_items limit 1;
  if exists (select 1 from public.news_topics where hidden) then
    raise exception 'Hidden topics visible';
  end if;

  set local role authenticated;
  perform set_config('request.jwt.claims',
    (claims || jsonb_build_object('email', 'student-' || admin_email))::text, true);
  if public.is_site_owner() or public.is_semester_admin('401')
     or exists (select 1 from public.site_admins)
     or exists (select 1 from public.profiles where id <> uid)
     or exists (select 1 from public.lecture_progress where user_id <> uid) then
    raise exception 'Student access too broad';
  end if;
  begin
    insert into public.site_admins(email) values (admin_email);
    raise exception 'Student could add an admin';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claims',
    (claims || jsonb_build_object('email', owner_email))::text, true);
  if not public.is_site_owner() or not public.is_semester_admin('402') then
    raise exception 'Owner check failed';
  end if;
  insert into public.site_admins(email, semesters) values (admin_email, array['401']);

  perform set_config('request.jwt.claims',
    (claims || jsonb_build_object('email', admin_email))::text, true);
  if public.is_site_owner() or not public.is_semester_admin('401')
     or public.is_semester_admin('402') then
    raise exception 'Wrong admin scope';
  end if;
  insert into public.news_items(id, semester, title) values (uid::text, '401', 'Test');
  begin
    update public.news_items set semester = '402' where id = uid::text;
    raise exception 'Admin could move news outside their semester';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claims',
    (claims || jsonb_build_object('email', owner_email))::text, true);
  delete from public.site_admins where email = admin_email;
  if not found then raise exception 'Owner could not remove test admin'; end if;
  reset role;
end;
$$;
rollback;
