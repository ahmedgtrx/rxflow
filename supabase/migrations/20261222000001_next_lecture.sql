-- Requires the topic progress, push badges and reorder migrations.
begin;
alter table public.news_topics
  add column status text not null default 'covered' check (status in ('covered','upcoming')),
  add column lecture_date date,
  add constraint lecture_date_only_upcoming check (status='upcoming' or lecture_date is null);

-- Keep historical checks if an admin temporarily moves a topic back to upcoming.
create policy "no checks on upcoming topics" on public.topic_progress
  as restrictive for insert to authenticated with check (
    not exists (select from public.news_topics t where t.id=topic_id and t.status='upcoming')
  );

-- Include upcoming status in stale-order checks. Covered-only snapshots remain compatible.
create or replace function public.reorder_topics(
  p_semester text, p_original_ids text[], p_ordered_ids text[], p_snapshot jsonb
) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  snapshot jsonb;
  current_ids text[];
  tied boolean;
begin
  if public.is_semester_admin(p_semester) is not true then
    raise insufficient_privilege using message = 'Semester admin access required.';
  end if;

  if coalesce(cardinality(p_original_ids), 0) < 2
     or array_ndims(p_original_ids) <> 1
     or array_ndims(p_ordered_ids) is distinct from 1
     or cardinality(p_original_ids) <> cardinality(p_ordered_ids)
     or (select count(distinct id) from unnest(p_original_ids) u(id) where btrim(id) <> '') <> cardinality(p_original_ids)
     or not (p_ordered_ids @> p_original_ids) then
    raise invalid_parameter_value using message = 'Expected a permutation of unique topic IDs.';
  end if;

  -- Serialize short admin writes, including inserts that row locks would miss.
  -- Public reads continue. The catalog resolves sections in the browser, so
  -- compare all visible grouping inputs and their order under the same lock.
  lock table public.news_topics in share row exclusive mode;
  select jsonb_agg(jsonb_build_array(id, coalesce(subject_id,''), coalesce(branch,''), coalesce(lecture_id,''))
                   || case when status='upcoming' then '["upcoming"]'::jsonb else '[]'::jsonb end
                   order by position, id),
         array_agg(id order by position, id) filter (where id = any(p_original_ids)),
         bool_or(copies > 1 and id = any(p_original_ids))
    into snapshot, current_ids, tied
    from (select *, count(*) over (partition by position) as copies
            from public.news_topics where semester = p_semester and not hidden) visible;
  if snapshot is distinct from p_snapshot or current_ids is distinct from p_original_ids then
    raise sqlstate 'PT409' using message = 'Topics changed. Refresh and try again.';
  end if;
  if (select count(distinct status) from public.news_topics
      where semester=p_semester and id=any(p_original_ids)) <> 1 then
    raise invalid_parameter_value using message = 'Reorder upcoming and covered topics separately.';
  end if;
  if p_original_ids = p_ordered_ids then return; end if;

  -- Each incoming ID takes the old ID's slot. If a slot is shared, break
  -- ties in the original read order first, keeping interleaved rows in place.
  with slots as (
    select id, case when tied then (row_number() over (order by position, id) - 1)::integer
                    else position end as slot
      from public.news_topics where semester = p_semester and not hidden
  ), desired as (
    select coalesce(m.new_id, s.id) as id, s.slot
      from slots s left join unnest(p_original_ids, p_ordered_ids) m(old_id, new_id)
        on m.old_id = s.id
  )
  update public.news_topics t set position = d.slot
    from desired d where t.id = d.id and t.semester = p_semester and not t.hidden
      and t.position <> d.slot;
end;
$$;

-- Upcoming announcements have no checkbox, so they must not add to the badge.
create or replace function rx_push.badge_count(device rx_push.devices, term text) returns bigint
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
    where t.semester=term and t.status='covered' and not t.hidden and s.added_at >= device.registered
      and device.prefs->>'topics'='true'
      and not exists (select from public.topic_progress p
        where p.user_id=device.owner_id and p.topic_id=t.id and p.semester=term)
  ) unchecked
$$;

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
    'upcoming',titles.upcoming,'count',titles.n,'title',titles.title,'ids',titles.ids,
    'badge',rx_push.badge_count(d,p.semester))
  from leased j join rx_push.batches q on q.id=j.batch
    join rx_push.devices d on d.id=j.device
    left join public.profiles p on p.id=d.owner_id
    cross join lateral (
      select count(*) n, count(*) filter (where t.status='upcoming') upcoming,
        min(left(coalesce(t.title,i.title),160)) title,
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
