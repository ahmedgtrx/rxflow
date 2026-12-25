-- Typed topic links: one list per topic instead of four fixed columns.
--
-- news_topics.links holds an array of {kind, url, label}. kind is one of
-- drive, telegram, youtube; url is the canonical https address the page
-- stores; label is the optional words on the button.
--
-- The older columns (sheet_url, sheet_label, audio_url, telegram_sheet_url,
-- telegram_url) are NOT dropped. The page keeps them in step with the list, so
-- a build that predates this change still shows the Drive and Telegram
-- buttons, and every link that works today keeps working.
--
-- supabase/rollback/topic-links-typed-rollback.sql reverses this file.
-- Safe to run more than once: the column, the function and the constraint are
-- created only when missing, and the copy fills rows that still have no list.

begin;

-- 1. Snapshot of every column this change reads, taken before anything is
--    written, so the pre-change values can be inspected or restored from
--    inside the database.
create table if not exists public.news_topics_links_backup as
select id, semester, sheet_url, sheet_label, audio_url, telegram_sheet_url, telegram_url, now() as snapshot_at
  from public.news_topics;

-- The snapshot is for the database, not for the site: no policy, no API read.
alter table public.news_topics_links_backup enable row level security;

-- 2. The list.
alter table public.news_topics add column if not exists links jsonb not null default '[]'::jsonb;

-- 3. What a stored link may be: an array of objects, each with a known kind and
--    an https address on that kind's own host. The database refuses anything
--    else, so an admin cannot store a link that points somewhere unexpected.
create or replace function public.news_topic_links_valid(p_links jsonb)
returns boolean
language sql
immutable
as $$
  select jsonb_typeof(p_links) = 'array'
     and not exists (
       select 1
         from jsonb_array_elements(p_links) as entry
        where jsonb_typeof(entry) <> 'object'
           or coalesce(entry->>'kind', '') not in ('drive', 'telegram', 'youtube')
           or case entry->>'kind'
                when 'drive' then coalesce(entry->>'url', '') !~* '^https://(drive|docs)\.google\.com/'
                when 'telegram' then coalesce(entry->>'url', '') !~* '^https://(www\.)?(t\.me|telegram\.me|telegram\.org)/'
                else coalesce(entry->>'url', '') !~* '^https://((www|m|music)\.)?(youtube\.com/(watch\?v=|shorts/|embed/|live/)|youtu\.be/)'
              end
     );
$$;

alter table public.news_topics drop constraint if exists news_topics_links_valid;
alter table public.news_topics add constraint news_topics_links_valid check (public.news_topic_links_valid(links));

-- 4. The list every existing row should hold, in the order the row shows its
--    buttons: slides, the Telegram post, then the recordings. 201-era rows put
--    Telegram posts in the Drive columns, so the host decides the kind, not
--    the column. An http address is stored as https. An address on any other
--    host is left out and still renders from its own column.
create or replace view public.news_topics_links_built as
select t.id,
       (select coalesce(jsonb_agg(a.entry order by a.ord), '[]'::jsonb)
          from jsonb_array_elements(jsonb_build_array(
            case when coalesce(t.sheet_url, '') <> '' then jsonb_strip_nulls(jsonb_build_object(
                   'kind', case when t.sheet_url ~* '^https?://(www\.)?(t\.me|telegram\.me|telegram\.org)/' then 'telegram' else 'drive' end,
                   'url', regexp_replace(t.sheet_url, '^http://', 'https://'),
                   'label', nullif(t.sheet_label, ''))) end,
            case when coalesce(t.telegram_sheet_url, '') <> '' then jsonb_strip_nulls(jsonb_build_object(
                   'kind', 'telegram',
                   'url', regexp_replace(t.telegram_sheet_url, '^http://', 'https://'))) end,
            case when coalesce(t.audio_url, '') <> '' then jsonb_strip_nulls(jsonb_build_object(
                   'kind', case when t.audio_url ~* '^https?://(www\.)?(t\.me|telegram\.me|telegram\.org)/' then 'telegram' else 'drive' end,
                   'url', regexp_replace(t.audio_url, '^http://', 'https://'),
                   'label', 'Audio')) end,
            case when coalesce(t.telegram_url, '') <> '' then jsonb_strip_nulls(jsonb_build_object(
                   'kind', 'telegram',
                   'url', regexp_replace(t.telegram_url, '^http://', 'https://'),
                   'label', 'Audio')) end
          )) with ordinality as a(entry, ord)
         where a.entry <> 'null'::jsonb
           and ( (a.entry->>'kind' = 'drive' and a.entry->>'url' ~* '^https://(drive|docs)\.google\.com/')
              or (a.entry->>'kind' = 'telegram' and a.entry->>'url' ~* '^https://(www\.)?(t\.me|telegram\.me|telegram\.org)/') )
       ) as links
  from public.news_topics as t;

-- 5. What the copy is about to do. left_out counts rows that still hold a link
--    the list could not take; those keep rendering from their own column.
select count(*) as topics,
       count(*) filter (where jsonb_array_length(b.links) > 0) as topics_with_links,
       count(*) filter (where jsonb_array_length(b.links) = 0
                          and (coalesce(t.sheet_url, '') <> '' or coalesce(t.audio_url, '') <> ''
                            or coalesce(t.telegram_sheet_url, '') <> '' or coalesce(t.telegram_url, '') <> '')) as left_out
  from public.news_topics as t
  join public.news_topics_links_built as b on b.id = t.id;

-- 6. Write it. Rows the page has already given a list are left alone.
update public.news_topics as t
set links = b.links
  from public.news_topics_links_built as b
 where b.id = t.id
   and t.links = '[]'::jsonb;

drop view public.news_topics_links_built;

commit;
