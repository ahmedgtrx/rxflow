-- One more 401 covered topic gets its lecture file: Bronchial asthma, part 2.
--
-- Source: the class's own 401 Drive folder
-- (https://drive.google.com/drive/folders/1jfB1if9qnexR9lJlCg6LXKappo-LDvKQ),
-- checked again on 2026-12-25. The folder
-- "L4 - MED401-2 - Chest - Bronchial Asthma Part 2 & ACOS" holds
-- "Airway Diseases & Bronchial Asthma .pdf": page 1 is the ACOS definition and
-- the asthma-with-systemic-disease block, which is the part-2 lecture. It is the
-- same document the class filed for L3 (identical size and md5), so the L3 topic
-- already opens it and this row now opens it too.
--
-- Every other row that still has no file was checked against the whole folder in
-- the same pass and has no deck there; those are listed for Ahmed, not written.
--
-- Guard is the same as 401-topic-sheet-links.sql: a row is touched only while
-- sheet_url and sheet_label are both null, so no existing link can be
-- overwritten. news_topics.links is kept in step with the older columns: the new
-- Drive entry goes first, which is the order topicLinksFromSlots() writes
-- (lecture file, then the recording), and any existing entry with the same URL
-- is not duplicated.
--
-- Rollback: supabase/rollback/401-topic-file-links-2-rollback.sql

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
               ), '[]'::jsonb),
    updated_at = now()
from (values
  ('401-chest-w4-bronchial-asthma-part-2',
   'https://drive.google.com/file/d/12K51dJkUliXHVsoqeDFFjw4SXW6DvmkO/view',
   'Slides')
) as v(id, sheet_url, sheet_label)
where t.id = v.id
  and t.semester = '401'
  and t.sheet_url is null
  and t.sheet_label is null
returning t.id, t.title, t.sheet_url, t.sheet_label, t.links;

commit;
