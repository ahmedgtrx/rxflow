-- The seven 401 rows Ahmed approved as near matches, plus the growth swap he
-- asked for. Applied 2026-12-25 17:36 EET.
--
-- Sources, all in the class 401 Drive folder
-- (https://drive.google.com/drive/folders/1jfB1if9qnexR9lJlCg6LXKappo-LDvKQ):
--   ACS                            L2 & 3 PPT - Ischemic heart diseases.pdf
--   Chest symptomatology (OSCE)    Chest MED - symptomatology-1 (1).pdf  (previous batch)
--   Chest history taking (OSCE)    Dr. Serag / Round 1.pdf
--   General examination (OSCE)     GENERAL EXAMINATION IMPRTAAAANT..pdf  (previous batch)
--   Local cardiac examination      R3 BOOK - Cardiological history & examination.pdf
--   Surgery history taking (OSCE)  History_Inspection_Palpation-surgery.pdf
--   COPD and asthma case           COPD-C Case.pdf
--   Growth abnormalities           L3 BOOK - Growth & Puberty 2.pdf, replacing L2
--
-- The growth row already had a file (L2 BOOK - Growth & Puberty 1.pdf, the same
-- deck as the w1 growth row). Its content is normal growth, measurement and
-- puberty; L3 is short stature, growth hormone and abnormal growth, which is
-- what the row is about. So that one row is a swap, not a fill, and the update
-- is guarded on the exact old URL: if the row no longer holds it, nothing is
-- touched.
--
-- Guard for the other seven is the same as 401-topic-sheet-links.sql: sheet_url
-- and sheet_label must both be null. news_topics.links is kept in step: the new
-- Drive entry goes first and any entry with the same URL, or with the URL being
-- replaced, is dropped, so a row never carries a link twice.
--
-- Rollback: supabase/rollback/401-topic-file-links-3-rollback.sql

begin;

update public.news_topics as t
set sheet_url = v.sheet_url,
    sheet_label = v.sheet_label,
    links = jsonb_build_array(
              jsonb_build_object('kind', 'drive', 'url', v.sheet_url, 'label', v.sheet_label)
            )
            || coalesce((
                 select jsonb_agg(entry)
                 from jsonb_array_elements(coalesce(t.links, '[]'::jsonb)) as entry
                 where entry->>'url' <> v.sheet_url
                   and (v.old_url is null or entry->>'url' <> v.old_url)
               ), '[]'::jsonb),
    updated_at = now()
from (values
  ('401-cardio-w3-acute-coronary-syndrome',
   'https://drive.google.com/file/d/1xw6a3pQBBpEzOUcE7dwZR_wWPJgFGSXU/view', 'Slides', null::text),
  ('401-chest-osce-w2-symptomatology',
   'https://drive.google.com/file/d/1eUDOZ-LvqtAZeGYUEYIihYX9Yh60fSyQ/view', 'Slides', null::text),
  ('401-chest-osce-w2-history-taking',
   'https://drive.google.com/file/d/1SQ641KKHvtQD-nvM_3cZiVfxZOh4l7y7/view', 'OSCE sheet', null::text),
  ('401-cardio-osce-w4-general-examination-and-pulse',
   'https://drive.google.com/file/d/1q7JZ-cuKwBSI8yGChje4xZlcjOUbgpya/view', 'OSCE sheet', null::text),
  ('401-ped-osce-w4-local-cardiac-examination',
   'https://drive.google.com/file/d/1K0PSF8587eCGWRuWmJ3s1kTVw6YVSwCi/view', 'Book', null::text),
  ('401-sur-osce-w2-history-taking',
   'https://drive.google.com/file/d/14k8Ybw-wXtMtcwbvq_uZL3VvRoOFjy4f/view', 'OSCE sheet', null::text),
  ('401-chest-osce-w4-copd-and-asthma-case',
   'https://drive.google.com/file/d/1MA3FvxV1ZoWvp5JUZvVrVG2RWZs8JyMN/view', 'Case', null::text),
  ('401-ped-w2-growth-abnormalities',
   'https://drive.google.com/file/d/1h1F0vhYqQYBLHnJkqek_PYHh1Pasql-7/view', 'Book',
   'https://drive.google.com/file/d/136SqaUc3ZCR41upwPsgf8FCpWkIB0kR9/view')
) as v(id, sheet_url, sheet_label, old_url)
where t.id = v.id
  and t.semester = '401'
  and (t.sheet_url is null or t.sheet_url = v.old_url)
returning t.id, t.sheet_url, t.sheet_label, t.links;

commit;
