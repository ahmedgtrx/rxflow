-- Run once after news-admin.sql. Deliberately fail on a second run so
-- later lecture checks cannot repopulate topics a student has unchecked.
begin;

create table public.topic_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  topic_id text not null,
  semester text not null,
  completed_at timestamptz not null default now(),
  primary key (user_id, topic_id)
);

alter table public.topic_progress enable row level security;
revoke all on public.topic_progress from public, anon, authenticated;
grant select, insert, delete on public.topic_progress to authenticated;
create policy "read own topics" on public.topic_progress
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "check own topics" on public.topic_progress
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "uncheck own topics" on public.topic_progress
  for delete to authenticated using ((select auth.uid()) = user_id);

-- The imported bulletin uses null or the topic's own ID for standalone topics.
insert into public.topic_progress (user_id, topic_id, semester, completed_at)
select p.user_id, t.id, t.semester, p.completed_at
from public.news_topics t
join public.lecture_progress p on p.semester = t.semester and p.lecture_id = t.lecture_id
where t.lecture_id <> t.id
union all
select p.user_id, t.id, t.semester, p.completed_at
from public.news_topics t
join public.news_progress p on p.semester = t.semester and p.news_id = 'topic:' || t.id
where t.lecture_id is null or t.lecture_id = t.id;

notify pgrst, 'reload schema';
commit;
