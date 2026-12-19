begin;
create schema rx_push;
revoke all on schema rx_push from public, anon, authenticated;
grant usage on schema rx_push to authenticated, service_role;

create table rx_push.config (
  singleton boolean primary key default true check (singleton),
  public_key text not null check (public_key ~ '^B[A-Za-z0-9_-]{86}$')
);
create table rx_push.devices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  endpoint text unique not null,
  keys jsonb not null,
  prefs jsonb not null,
  registered timestamptz not null default clock_timestamp()
);
create index on rx_push.devices(owner_id);
create table rx_push.batches (
  id uuid primary key default gen_random_uuid(),
  semester text not null,
  category text not null,
  subject text not null,
  created timestamptz not null default clock_timestamp(),
  ready timestamptz not null default clock_timestamp(),
  expanded boolean not null default false
);
create index on rx_push.batches(ready) where not expanded;
create table rx_push.sources (
  entity text not null,
  source_id text not null,
  batch uuid references rx_push.batches on delete cascade,
  primary key(entity, source_id)
);
create index on rx_push.sources(batch);
create table rx_push.jobs (
  batch uuid references rx_push.batches on delete cascade,
  device uuid references rx_push.devices on delete cascade,
  due timestamptz not null default now(),
  attempts int not null default 0,
  lease uuid,
  primary key(batch,device)
);
create index on rx_push.jobs(due);
create index on rx_push.jobs(device);
alter table rx_push.config enable row level security;
alter table rx_push.devices enable row level security;
alter table rx_push.batches enable row level security;
alter table rx_push.sources enable row level security;
alter table rx_push.jobs enable row level security;
revoke all on all tables in schema rx_push from public, anon, authenticated;
grant select, insert, update, delete on all tables in schema rx_push to service_role;

create function rx_push.public_key() returns text
language sql stable security definer set search_path = '' as $$
  select public_key from rx_push.config where auth.uid() is not null
$$;

create function rx_push.save(sub jsonb, preferences jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  url text := sub->>'endpoint';
  k jsonb := sub->'keys';
  p jsonb := '{"topics":true,"subject_news":true,"general_news":true}' || coalesce(preferences,'{}'::jsonb);
begin
  if uid is null or rx_push.public_key() is null then raise exception 'Push unavailable'; end if;
  if (length(url) <= 2048 and
      url ~ '^https://(fcm[.]googleapis[.]com/(fcm/send|wp)/|web[.]push[.]apple[.]com/|updates[.]push[.]services[.]mozilla[.]com/wpush/v[12]/)[A-Za-z0-9_:-]{16,}$'
      and k - array['auth','p256dh'] = '{}'::jsonb
      and k->>'auth' ~ '^[A-Za-z0-9_-]{22}$'
      and k->>'p256dh' ~ '^B[A-Za-z0-9_-]{86}$'
      and jsonb_typeof(k->'auth') = 'string'
      and jsonb_typeof(p->'topics') = 'boolean'
      and jsonb_typeof(p->'subject_news') = 'boolean'
      and jsonb_typeof(p->'general_news') = 'boolean'
      and p - array['topics','subject_news','general_news'] = '{}'::jsonb) is not true
  then raise exception 'Invalid subscription or preferences'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  update rx_push.devices set prefs = p
    where owner_id = uid and endpoint = url and keys = k;
  if found then return; end if;
  if (select count(*) from rx_push.devices where owner_id = uid) >= 20 then
    raise exception 'Device limit reached';
  end if;
  insert into rx_push.devices(owner_id,endpoint,keys,prefs)
    values(uid,url,k,p) on conflict(endpoint) do nothing;
  if not found then raise exception 'Renew browser subscription'; end if;
end $$;

create function rx_push.preferences(url text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select prefs from rx_push.devices where endpoint=url and owner_id=auth.uid()
$$;
create function rx_push.remove(url text) returns void
language sql security definer set search_path = '' as $$
  delete from rx_push.devices where endpoint=url and owner_id=auth.uid()
$$;

create function public.push_public_key() returns text language sql stable set search_path = ''
as $$ select rx_push.public_key() $$;
create function public.save_push_subscription(p_subscription jsonb,p_preferences jsonb) returns void
language sql set search_path = '' as $$ select rx_push.save(p_subscription,p_preferences) $$;
create function public.get_push_preferences(p_endpoint text) returns jsonb
language sql stable set search_path = '' as $$ select rx_push.preferences(p_endpoint) $$;
create function public.remove_push_subscription(p_endpoint text) returns void
language sql set search_path = '' as $$ select rx_push.remove(p_endpoint) $$;

-- PostgREST sets request.path. Only direct app inserts qualify, never RPC imports or SQL.
create function rx_push.enqueue() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  kind text;
  subject_key text;
  group_id uuid;
begin
  if new.hidden or auth.uid() is null
     or current_setting('request.path',true) is distinct from '/' || tg_table_name
     or not exists(select from rx_push.config) then return new; end if;

  if tg_table_name = 'news_topics' then
    kind := 'topics';
    subject_key := coalesce(new.subject_id,'');
    perform pg_advisory_xact_lock(hashtextextended(new.semester || ':' || subject_key, 1));
    select id into group_id from rx_push.batches
      where not expanded and semester=new.semester and subject=subject_key
        and category=kind and ready > clock_timestamp()
      order by created desc limit 1 for update;
    if found then
      update rx_push.batches set ready=least(created+interval '3 minutes',clock_timestamp()+interval '45 seconds')
        where id=group_id;
    end if;
  else
    subject_key := coalesce(new.subject_ids[1],'');
    kind := case when subject_key='' then 'general_news' else 'subject_news' end;
  end if;
  if group_id is null then
    insert into rx_push.batches(semester,category,subject,ready)
      values(new.semester,kind,subject_key,clock_timestamp() +
        case when kind='topics' then interval '45 seconds' else interval '0 seconds' end)
      returning id into group_id;
  end if;
  insert into rx_push.sources values(tg_table_name,new.id,group_id) on conflict do nothing;
  return new;
end $$;
create trigger push_topics after insert on public.news_topics for each row execute function rx_push.enqueue();
create trigger push_news after insert on public.news_items for each row execute function rx_push.enqueue();

-- Called only by the worker. Lease one small parallel send at a time.
create function public.claim_push(p_key text) returns setof jsonb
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
    'count',titles.n,'title',titles.title)
  from leased j join rx_push.batches q on q.id=j.batch
    join rx_push.devices d on d.id=j.device
    left join public.profiles p on p.id=d.owner_id
    cross join lateral (
      select count(*) n,min(left(coalesce(t.title,i.title),160)) title
      from rx_push.sources s
      left join public.news_topics t on s.entity='news_topics' and t.id=s.source_id
        and not t.hidden and t.semester=q.semester and coalesce(t.subject_id,'')=q.subject
      left join public.news_items i on s.entity='news_items' and i.id=s.source_id
        and not i.hidden and i.semester=q.semester and coalesce(i.subject_ids[1],'')=q.subject
      where s.batch=q.id and (t.id is not null or i.id is not null)
    ) titles;
end $$;

create function public.finish_push(p_results jsonb) returns void
language plpgsql set search_path = '' as $$
declare r record;
begin
  for r in select * from jsonb_to_recordset(p_results)
    as x(batch uuid,device uuid,lease uuid,outcome text) loop
    if r.outcome='retry' then
      update rx_push.jobs set lease=null,due=now()+interval '1 minute'*power(3,attempts-1)
        where batch=r.batch and device=r.device and lease=r.lease;
    else
      delete from rx_push.jobs where batch=r.batch and device=r.device and lease=r.lease;
      if found and r.outcome='expired' then
        delete from rx_push.devices where id=r.device;
      end if;
    end if;
  end loop;
end $$;

revoke execute on all functions in schema rx_push from public,anon,authenticated;
grant execute on function rx_push.public_key(),rx_push.save(jsonb,jsonb),
  rx_push.preferences(text),rx_push.remove(text) to authenticated;
revoke execute on function public.push_public_key(),public.save_push_subscription(jsonb,jsonb),
  public.get_push_preferences(text),public.remove_push_subscription(text),
  public.claim_push(text),public.finish_push(jsonb) from public,anon,authenticated;
grant execute on function public.push_public_key(),public.save_push_subscription(jsonb,jsonb),
  public.get_push_preferences(text),public.remove_push_subscription(text) to authenticated;
grant execute on function public.claim_push(text),public.finish_push(jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
