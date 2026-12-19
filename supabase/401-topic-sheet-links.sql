-- Exact-title slide matches for three 401 lecture topics. The IHD topic remains unlinked.
update public.news_topics as t
set sheet_url = v.sheet_url,
    sheet_label = 'Slides',
        updated_at = now()
        from (values
          ('401-cardio-w4-pulmonary-embolism', 'https://docs.google.com/presentation/d/1N4XIY296nvaftsjrXUEbYUaGH2-UJBT0/edit'),
            ('401-chest-w2-pulmonary-function-tests', 'https://docs.google.com/presentation/d/1Mmhs4dDXGXUrbnaAsyJrdUYrvmcjyAcL/edit'),
              ('401-chest-w4-copd', 'https://docs.google.com/presentation/d/1PACcUxzW1u-nj8MM9F_HZpuGwTf9GOku/edit')
              ) as v(id, sheet_url)
              where t.id = v.id
                and t.semester = '401'
                  and t.kind = 'lecture'
                    and t.sheet_url is null
                      and t.sheet_label is null
                      returning t.id, t.title, t.sheet_url, t.sheet_label;
