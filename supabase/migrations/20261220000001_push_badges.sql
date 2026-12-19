begin;

-- Keep one timestamp per published item after the delivery queue expires.
-- Imported content never enters sources, and edits do not reset the timestamp.
alter table rx_push.sources
  drop constraint sources_batch_fkey,
  add constraint sources_batch_fkey foreign key(batch) references rx_push.batches on delete set null,
  add column added_at timestamptz;
update rx_push.sources s set added_at=b.created from rx_push.batches b where b.id=s.batch;
alter table rx_push.sources alter column added_at set not null,
  alter column added_at set default clock_timestamp();

create function rx_push.badge_count(device rx_push.devices, term text) returns bigint
language sql stable set search_path = '' as $$
  select count(*) from (
    select i.id from public.news_items i
    join rx_push.sources s on s.entity='news_items' and s.source_id=i.id
    where i.semester=term and not i.hidden and s.added_at >= device.registered
      and device.prefs->>(case when coalesce(i.subject_ids[1],'')=''
        then 'general_news' else 'subject_news' end)='true'
      and not exists (select from public.news_progress p
        where p.user_id=device.owner_id and p.news_id=i.id and p.semester=term)
    union all
    select t.id from public.news_topics t
    join rx_push.sources s on s.entity='news_topics' and s.source_id=t.id
    where t.semester=term and not t.hidden and s.added_at >= device.registered
      and device.prefs->>'topics'='true'
      and not exists (select from public.topic_progress p
        where p.user_id=device.owner_id and p.topic_id=t.id and p.semester=term)
  ) unchecked
$$;

create function rx_push.my_badge(url text) returns bigint
language sql stable security definer set search_path = '' as $$
  select rx_push.badge_count(d,p.semester)
  from rx_push.devices d join public.profiles p on p.id=d.owner_id
  where d.endpoint=url and d.owner_id=auth.uid()
$$;

create function public.get_push_badge(p_endpoint text) returns bigint
language sql stable set search_path = '' as $$ select rx_push.my_badge(p_endpoint) $$;

revoke execute on function rx_push.badge_count(rx_push.devices,text),
  rx_push.my_badge(text),public.get_push_badge(text) from public,anon,authenticated;
grant execute on function rx_push.badge_count(rx_push.devices,text) to service_role;
grant execute on function rx_push.my_badge(text),public.get_push_badge(text) to authenticated;

create or replace function public.claim_push(p_key text) returns setof jsonb
language plpgsql set search_path = '' as $$
declare b rx_push.batches;
begin
  if not exists(select from rx_push.config where public_key=p_key) then
    raise exception 'Check push configuration';
  end if;
  delete from rx_push.batches where created < now()-interval '24 hours';
  for b in select * from rx_push.batches where not expanded and ready <= now()
           order by ready limit 20 for update skip locked loop
    insert into rx_push.jobs(batch,device)
      select b.id,d.id from rx_push.devices d join public.profiles p on p.id=d.owner_id
      where p.semester=b.semester and d.registered <= b.created and d.prefs->>b.category='true'
      on conflict do nothing;
    update rx_push.batches set expanded=true where id=b.id;
  end loop;

  -- Recheck semester, opt-in and visible content on every lease, including retries.
  return query
  with picked as (
    select batch,device from rx_push.jobs where due<=now() and attempts<5
      order by due limit 10 for update skip locked
  ), leased as (
    update rx_push.jobs j set lease=gen_random_uuid(),attempts=attempts+1,due=now()+interval '2 minutes'
      from picked x where j.batch=x.batch and j.device=x.device returning j.*
  )
  select jsonb_build_object('batch',q.id,'device',d.id,'lease',j.lease,
    'semester',q.semester,'category',q.category,'subject',q.subject,
    'subscription',case when p.semester=q.semester and d.prefs->>q.category='true' and titles.n>0
      then jsonb_build_object('endpoint',d.endpoint,'keys',d.keys) end,
    'count',titles.n,'title',titles.title,'ids',titles.ids,
    'badge',rx_push.badge_count(d,p.semester))
  from leased j join rx_push.batches q on q.id=j.batch
    join rx_push.devices d on d.id=j.device
    left join public.profiles p on p.id=d.owner_id
    cross join lateral (
      select count(*) n,min(left(coalesce(t.title,i.title),160)) title,
        array_agg(s.source_id order by s.added_at,s.source_id) ids
      from rx_push.sources s
      left join public.news_topics t on s.entity='news_topics' and t.id=s.source_id
        and not t.hidden and t.semester=q.semester and coalesce(t.subject_id,'')=q.subject
      left join public.news_items i on s.entity='news_items' and i.id=s.source_id
        and not i.hidden and i.semester=q.semester and coalesce(i.subject_ids[1],'')=q.subject
      where s.batch=q.id and (t.id is not null or i.id is not null)
    ) titles;
end $$;

notify pgrst, 'reload schema';
commit;
