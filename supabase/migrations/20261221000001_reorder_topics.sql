-- Apply after admin-semester-scope.sql and the news_topics branch column.
begin;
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
                   order by position, id),
         array_agg(id order by position, id) filter (where id = any(p_original_ids)),
         bool_or(copies > 1 and id = any(p_original_ids))
    into snapshot, current_ids, tied
    from (select *, count(*) over (partition by position) as copies
            from public.news_topics where semester = p_semester and not hidden) visible;
  if snapshot is distinct from p_snapshot or current_ids is distinct from p_original_ids then
    raise sqlstate 'PT409' using message = 'Topics changed. Refresh and try again.';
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
revoke all on function public.reorder_topics(text,text[],text[],jsonb) from public, anon;
grant execute on function public.reorder_topics(text,text[],text[],jsonb) to authenticated;
commit;
