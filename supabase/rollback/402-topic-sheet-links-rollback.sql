-- Reverse the rows in supabase/402-topic-sheet-links.sql only if they still hold those values.

update public.news_topics as t
set sheet_url = null, sheet_label = null, updated_at = now()
from (values
  ('402-ger-assessment-1', 'https://drive.google.com/file/d/1aB3TvD7WE2P23AK7QLOgfMvE4EfCs4it/view'),
  ('402-ger-assessment-2', 'https://drive.google.com/file/d/1aB3TvD7WE2P23AK7QLOgfMvE4EfCs4it/view'),
  ('402-admin-mxuhw91zzlfl', 'https://drive.google.com/file/d/1aB3TvD7WE2P23AK7QLOgfMvE4EfCs4it/view'),
  ('402-admin-mxqcgklte93e', 'https://drive.google.com/file/d/13rvr8kp6L8BMEQuk_NEcZ1t_m97jNwJu/view'),
  ('402-ped-chd-shunts', 'https://drive.google.com/file/d/1ioAy_kg4Kcv47IAfZqzeDkpTSm8cBolW/view'),
  ('402-rad-nuclear', 'https://drive.google.com/file/d/1Eb_g-Wb01tTvri1hNmdN3L7vNVJ0zwhA/view'),
  ('402-admin-mxuhv94fedd3', 'https://drive.google.com/file/d/12B7Wqu8Shg2DkFHF1CtfdZ1v-B0V-tEt/view')
) as v(id, sheet_url)
where t.id = v.id
  and t.semester = '402'
  and t.kind = 'lecture'
  and t.sheet_url = v.sheet_url
  and t.sheet_label = 'Slides';
