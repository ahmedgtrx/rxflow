-- Reverse supabase/401-topic-file-links-3.sql only while each row still holds
-- what that file wrote. The seven filled rows go back to no file, and the growth
-- row goes back to L2 BOOK - Growth & Puberty 1.pdf.

begin;

-- seven fills: clear the file and drop its entry from links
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
  ('401-cardio-w3-acute-coronary-syndrome',
   'https://drive.google.com/file/d/1xw6a3pQBBpEzOUcE7dwZR_wWPJgFGSXU/view'),
  ('401-chest-osce-w2-symptomatology',
   'https://drive.google.com/file/d/1eUDOZ-LvqtAZeGYUEYIihYX9Yh60fSyQ/view'),
  ('401-chest-osce-w2-history-taking',
   'https://drive.google.com/file/d/1SQ641KKHvtQD-nvM_3cZiVfxZOh4l7y7/view'),
  ('401-cardio-osce-w4-general-examination-and-pulse',
   'https://drive.google.com/file/d/1q7JZ-cuKwBSI8yGChje4xZlcjOUbgpya/view'),
  ('401-ped-osce-w4-local-cardiac-examination',
   'https://drive.google.com/file/d/1K0PSF8587eCGWRuWmJ3s1kTVw6YVSwCi/view'),
  ('401-sur-osce-w2-history-taking',
   'https://drive.google.com/file/d/14k8Ybw-wXtMtcwbvq_uZL3VvRoOFjy4f/view'),
  ('401-chest-osce-w4-copd-and-asthma-case',
   'https://drive.google.com/file/d/1MA3FvxV1ZoWvp5JUZvVrVG2RWZs8JyMN/view')
) as v(id, sheet_url)
where t.id = v.id
  and t.semester = '401'
  and t.sheet_url = v.sheet_url;

-- the growth swap: put L2 back
update public.news_topics as t
set sheet_url = 'https://drive.google.com/file/d/136SqaUc3ZCR41upwPsgf8FCpWkIB0kR9/view',
    sheet_label = 'Book',
    links = jsonb_build_array(
              jsonb_build_object('kind', 'drive',
                'url', 'https://drive.google.com/file/d/136SqaUc3ZCR41upwPsgf8FCpWkIB0kR9/view',
                'label', 'Book')
            )
            || coalesce((
                 select jsonb_agg(entry)
                 from jsonb_array_elements(coalesce(t.links, '[]'::jsonb)) as entry
                 where entry->>'url' <> 'https://drive.google.com/file/d/1h1F0vhYqQYBLHnJkqek_PYHh1Pasql-7/view'
                   and entry->>'url' <> 'https://drive.google.com/file/d/136SqaUc3ZCR41upwPsgf8FCpWkIB0kR9/view'
               ), '[]'::jsonb),
    updated_at = now()
where t.id = '401-ped-w2-growth-abnormalities'
  and t.semester = '401'
  and t.sheet_url = 'https://drive.google.com/file/d/1h1F0vhYqQYBLHnJkqek_PYHh1Pasql-7/view';

commit;
