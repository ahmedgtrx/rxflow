-- Reverse the rows in supabase/401-topic-sheet-links.sql only if they still hold those values.
update public.news_topics as t
set sheet_url = null, sheet_label = null, updated_at = now()
from (values
    ('401-cardio-w4-pulmonary-embolism', 'https://docs.google.com/presentation/d/1N4XIY296nvaftsjrXUEbYUaGH2-UJBT0/edit'),
    ('401-chest-w2-pulmonary-function-tests', 'https://docs.google.com/presentation/d/1Mmhs4dDXGXq6Rim4-umDbuCeBXC4pH_QY/edit'),
    ('401-chest-w4-copd', 'https://docs.google.com/presentation/d/1PACcUxzW1u-nj8MM9F_HZpuGwTf9GOku/edit')
  ) as v(id, sheet_url)
where t.id = v.id
  and t.semester = '401'
  and t.kind = 'lecture'
  and t.sheet_url = v.sheet_url
  and t.sheet_label = 'Slides';
