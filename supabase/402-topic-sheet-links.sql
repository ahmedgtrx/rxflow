-- Exact-title Drive matches for seven 402 lecture topics.
-- The four 402 topics left without a link have no matching file in the class folder:
--   gyna402 "Abnormal uterine bleeding", med402-2 "Old age & women's psychiatry",
--   med402-2 "Headache and fascial pain", and the hidden placeholder row titled "x".
-- The geriatrics rows share one lecture PDF: the class folder holds a single
-- "L1&2&3 - MED402-1 - Geriatric - Geriatric assessment and changes" file.
update public.news_topics as t
set sheet_url = v.sheet_url,
    sheet_label = 'Slides',
    updated_at = now()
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
  and t.sheet_url is null
  and t.sheet_label is null
returning t.id, t.title, t.sheet_url, t.sheet_label;
