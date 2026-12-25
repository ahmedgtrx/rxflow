-- Reverse supabase/401-topic-file-links-2.sql only while the row still holds
-- the values that file wrote. The Drive entry is removed from links as well, so
-- the row goes back to the single recording it carried before.

begin;

update public.news_topics as t
set sheet_url = null,
    sheet_label = null,
    links = coalesce((
              select jsonb_agg(entry)
              from jsonb_array_elements(coalesce(t.links, '[]'::jsonb)) as entry
              where entry->>'url' <> v.sheet_url
            ), '[]'::jsonb),
    updated_at = now()
from (values
  ('401-chest-w4-bronchial-asthma-part-2',
   'https://drive.google.com/file/d/12K51dJkUliXHVsoqeDFFjw4SXW6DvmkO/view')
) as v(id, sheet_url)
where t.id = v.id
  and t.semester = '401'
  and t.sheet_url = v.sheet_url
  and t.sheet_label = 'Slides';

commit;
