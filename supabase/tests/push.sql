-- Disposable local Supabase database only, run as postgres after the migration.
begin;
do $$
declare
  uid uuid := gen_random_uuid();
  key_value text := 'B'||repeat('a',86);
  url text := 'https://web.push.apple.com/'||uid::text;
  sub jsonb := jsonb_build_object('endpoint',url,'keys',
    jsonb_build_object('auth',repeat('a',22),'p256dh',key_value));
  j jsonb;
begin
  assert not has_function_privilege('authenticated','public.claim_push(text)','execute');
  assert not has_function_privilege('anon','public.push_public_key()','execute');
  assert not has_function_privilege('anon','public.get_push_badge(text)','execute');
  assert not has_function_privilege('authenticated','rx_push.badge_count(rx_push.devices,text)','execute');
  assert not has_table_privilege('authenticated','rx_push.devices','select');
  insert into rx_push.config(public_key) values(key_value);
  insert into auth.users(id) values(uid);
  perform set_config('request.jwt.claim.sub',uid::text,true);
  perform public.set_my_semester('401');
  perform set_config('request.path','/news_items',true);
  insert into public.news_items(id,semester,title) values('old','401','Before opt-in');
  perform public.save_push_subscription(sub,'{}');
  assert public.get_push_badge(url)=0;
  assert public.get_push_preferences(url) = '{"topics":true,"subject_news":true,"general_news":true}'::jsonb;
  perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  assert public.get_push_preferences(url) is null;
  assert public.get_push_badge(url) is null;
  perform public.remove_push_subscription(url);
  perform set_config('request.jwt.claim.sub',uid::text,true);
  assert public.get_push_preferences(url) is not null;
  perform set_config('request.path','/rpc/seed_news',true);
  insert into public.news_topics(id,semester,title) values('seed','401','Seed');
  assert not exists(select from rx_push.sources where source_id='seed');
  perform set_config('request.path','/news_topics',true);
  insert into public.news_topics(id,semester,subject_id,title) values
    ('a','401','med','A'),('b','401','med','B'),('c','301','med','C'),('d','401','ped','D');
  update public.news_topics set title='Edit' where id='a';
  update public.news_topics set hidden=true where id='d';
  assert (select count(*) from rx_push.batches)=4;
  assert (select count(*) from rx_push.sources)=5;
  update rx_push.batches set ready=now();
  select x into strict j from public.claim_push(key_value) x where x->>'subscription' is not null;
  assert j->>'count'='2' and j->>'semester'='401';
  assert j->'ids'='["a","b"]'::jsonb and j->>'badge'='2';
  insert into public.topic_progress(user_id,topic_id,semester) values(uid,'a','401');
  assert public.get_push_badge(url)=1;
  delete from public.topic_progress where user_id=uid and topic_id='a';
  assert public.get_push_badge(url)=2;
  assert not exists(select from public.claim_push(key_value));
  perform public.finish_push(jsonb_build_array(j||'{"outcome":"retry"}'::jsonb));
  perform public.set_my_semester('301');
  update rx_push.jobs set due=now() where lease is null;
  select x into strict j from public.claim_push(key_value) x;
  assert j->>'subscription' is null;
  perform set_config('request.path','/news_items',true);
  insert into public.news_items(id,semester,title,subject_ids) values
    ('e','301','Tagged',array['one','two']),('f','301','General',null);
  perform public.save_push_subscription(sub,'{"general_news":false}');
  update rx_push.batches set ready=now();
  select x into strict j from public.claim_push(key_value) x;
  assert j->>'category'='subject_news' and j->>'subject'='one';
  assert j->'ids'='["e"]'::jsonb and j->>'badge'='2';
  insert into public.news_progress(user_id,news_id,semester) values(uid,'e','301');
  assert public.get_push_badge(url)=1;
  delete from rx_push.batches where semester='301' and category='topics';
  assert public.get_push_badge(url)=1;
  insert into public.topic_progress(user_id,topic_id,semester) values(uid,'c','301');
  assert public.get_push_badge(url)=0;
  perform public.finish_push(jsonb_build_array(j||'{"outcome":"expired"}'::jsonb));
  assert public.get_push_preferences(url) is null;
end $$;
rollback;
