-- Reverse supabase/topic-links-typed.sql.
--
-- The older columns were never dropped and the page writes them from the list
-- on every save, so after this file the Drive and Telegram buttons come back
-- exactly as they were. Links of kind youtube have no older column and go with
-- the column itself.
--
-- The backup table is dropped last so the database ends where it started;
-- remove that statement if the pre-change values should be kept.

begin;

drop view if exists public.news_topics_links_built;
alter table public.news_topics drop constraint if exists news_topics_links_valid;
alter table public.news_topics drop column if exists links;
drop function if exists public.news_topic_links_valid(jsonb);
drop table if exists public.news_topics_links_backup;

commit;
