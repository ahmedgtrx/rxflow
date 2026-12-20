-- Reverse supabase/402-topic-telegram-links.sql only where the row still holds those links.
update public.news_topics as t
set sheet_url = v.sheet_url, audio_url = v.audio_url, telegram_sheet_url = null, telegram_url = null, updated_at = now()
from (values
  ('402-admin-mxuhw91zzlfl', 'https://t.me/rxflowinfographics/266'::text, ''::text, 'https://drive.google.com/file/d/1aB3TvD7WE2P23AK7QLOgfMvE4EfCs4it/view'::text, null::text),
  ('402-endo-1-acromegaly', 'https://t.me/rxflowinfographics/229'::text, 'https://t.me/rxflowinfographics/343'::text, 'https://drive.google.com/file/d/1RkQHonYsUPasWuc6cazmB_ZSIQu-NPq4/view'::text, 'https://drive.google.com/file/d/1Pp3JN8k0GhFf_A7OyxO2lF9CDZQ_iQJZ/view'::text),
  ('402-ger-assessment-1', 'https://t.me/rxflowinfographics/82'::text, 'https://t.me/rxflowinfographics/83'::text, 'https://drive.google.com/file/d/1aB3TvD7WE2P23AK7QLOgfMvE4EfCs4it/view'::text, null::text),
  ('402-ger-assessment-2', 'https://t.me/rxflowinfographics/228'::text, ''::text, 'https://drive.google.com/file/d/1aB3TvD7WE2P23AK7QLOgfMvE4EfCs4it/view'::text, null::text),
  ('402-med-endo-diabetes-1', 'https://t.me/rxflowinfographics/227'::text, 'https://t.me/rxflowinfographics/334'::text, 'https://drive.google.com/file/d/1uMMNxzQ4qHReJnhIzV9UJOjHLDh-YW8H/view'::text, null::text),
  ('402-admin-mxqcgklte93e', 'https://t.me/rxflowinfographics/275'::text, 'https://t.me/rxflowinfographics/338'::text, 'https://drive.google.com/file/d/13rvr8kp6L8BMEQuk_NEcZ1t_m97jNwJu/view'::text, null::text),
  ('402-admin-mxuhur0s9ssl', ''::text, 'https://t.me/rxflowinfographics/339'::text, null::text, null::text),
  ('402-endo-2-prolactin', 'https://t.me/rxflowinfographics/224'::text, 'https://t.me/rxflowinfographics/332'::text, 'https://docs.google.com/presentation/d/1bo_QR3es5vqSQ5qzkzcWGmk4fvKN2FLx/edit'::text, 'https://drive.google.com/file/d/1SpBtb409MGzPU00B_FWsual-wZQSlJPf/view'::text),
  ('402-endo-3-siadh', 'https://t.me/rxflowinfographics/226'::text, ''::text, 'https://drive.google.com/file/d/1qrWg3Ctbq4ZQFnkv4odc5nhAB6lXk64m/view'::text, 'https://drive.google.com/file/d/1VjXfuxw3jeLY-G7dUpPTYsDoqeAkpsnZ/view'::text),
  ('402-endo-4-diabetes-insipidus', 'https://t.me/rxflowinfographics/225'::text, 'https://t.me/rxflowinfographics/333'::text, 'https://docs.google.com/presentation/d/1AGuFx1C3QGZ3K6_4HRr3gS_DTN1RYvjp/edit'::text, 'https://drive.google.com/file/d/1VjXfuxw3jeLY-G7dUpPTYsDoqeAkpsnZ/view'::text),
  ('402-neuro-1-hemiplegia', 'https://t.me/rxflowinfographics/275'::text, 'https://t.me/rxflowinfographics/338'::text, 'https://drive.google.com/file/d/13rvr8kp6L8BMEQuk_NEcZ1t_m97jNwJu/view'::text, 'https://drive.google.com/file/d/1DTl-bTdj_p3k4DotHA2OagBE7-kHplSZ/view'::text),
  ('402-psych-anxiety-ocd', 'https://t.me/rxflowinfographics/278'::text, ''::text, 'https://drive.google.com/file/d/184ZNZ2oJMgUv4F6CytkkcMoxPVWqSMgJ/view'::text, null::text),
  ('402-psych-history-mse', 'https://t.me/rxflowinfographics/281'::text, 'https://t.me/rxflowinfographics/340'::text, 'https://drive.google.com/file/d/1WVkn573OPUIe6d8GVoZ-XwYiVY2tNiro/view'::text, null::text),
  ('402-psych-mood', 'https://t.me/rxflowinfographics/283'::text, 'https://t.me/rxflowinfographics/341'::text, 'https://drive.google.com/file/d/13a1UVCqlXm5LVSFO0KdFdnhQaScRUXb-/view'::text, null::text),
  ('402-psych-old-age', 'https://t.me/rxflowinfographics/286'::text, ''::text, null::text, null::text),
  ('402-admin-mxuhv94fedd3', 'https://t.me/rxflowinfographics/102'::text, 'https://t.me/rxflowinfographics/313'::text, 'https://drive.google.com/file/d/12B7Wqu8Shg2DkFHF1CtfdZ1v-B0V-tEt/view'::text, null::text),
  ('402-sur-1-breast', 'https://t.me/rxflowinfographics/103'::text, 'https://t.me/rxflowinfographics/311'::text, 'https://docs.google.com/presentation/d/12EOefG1URIk3AW1VdBToNiOCKzfVnJPp/edit'::text, 'https://drive.google.com/file/d/1fUZpFE4JMih2MoHmSKnL4vS1qRXR0sPP/view'::text),
  ('402-sur-1-breast-cancer', 'https://t.me/rxflowinfographics/101'::text, 'https://t.me/rxflowinfographics/312'::text, 'https://drive.google.com/file/d/1et5Ub1YQMuXKvFcOCEd22WhYnNOHqP52/view'::text, null::text),
  ('402-sur-1-thyroid-1', 'https://t.me/rxflowinfographics/105'::text, 'https://t.me/rxflowinfographics/309'::text, 'https://docs.google.com/presentation/d/1WsOifJbXGje9fnNlUbVI5uvwJkXqN7MS/edit'::text, 'https://drive.google.com/file/d/1XiAdoaPkhUl4ejw1guTIAIVO_og3PJ-O/view'::text),
  ('402-sur-1-thyroid-2', 'https://t.me/rxflowinfographics/104'::text, 'https://t.me/rxflowinfographics/310'::text, 'https://docs.google.com/presentation/d/16yB6iyb4J4mYYyfQdAoViGsAfmAE9ewX/edit'::text, 'https://drive.google.com/file/d/1VdI1XwFdFIPxf9Jfy6WVY9W0U-UGPf8R/view'::text),
  ('402-pad-1-development', 'https://t.me/rxflowinfographics/193'::text, 'https://t.me/rxflowinfographics/324'::text, 'https://drive.google.com/file/d/1JHZUqMw8mPbgZsXo77mDFYsfAqAWu7-T/view'::text, 'https://drive.google.com/file/d/1ME4n9d1JYUcYw5ABuLcf_e3250y38PC7/view'::text),
  ('402-pad-2-growth-curves', 'https://t.me/rxflowinfographics/195'::text, 'https://t.me/rxflowinfographics/325'::text, 'https://drive.google.com/file/d/1dMXsGWe7H32gtmzyGyd96pam5_zzYNct/view'::text, 'https://drive.google.com/file/d/1tRAKaviPtrqKpqJeIe7Dc6ViIqyIDVOB/view'::text),
  ('402-pad-3-growth-disorders', 'https://t.me/rxflowinfographics/194'::text, 'https://t.me/rxflowinfographics/326'::text, 'https://drive.google.com/file/d/1bqSHuIpfUyeVY7vHnwFLo0lrJLaCITNE/view'::text, 'https://drive.google.com/file/d/1kVvdBQxYDC77we6JOCECo8-xED0RivMV/view'::text),
  ('402-pad-4-puberty', 'https://t.me/rxflowinfographics/190'::text, 'https://t.me/rxflowinfographics/327'::text, 'https://drive.google.com/file/d/1grPkqwN0wQ0Nf4PJl26UKmkk8bEb0crm/view'::text, 'https://drive.google.com/file/d/1QfH4QDLbmgqeeEtipEKXIHhO89AGTiAS/view'::text),
  ('402-pad-5-nutrition', 'https://t.me/rxflowinfographics/192'::text, 'https://t.me/rxflowinfographics/328'::text, 'https://drive.google.com/file/d/1LvrQg_9ZDi4vs7GuT3FoNcxvxTTJShQx/view'::text, 'https://drive.google.com/file/d/1NY5CKt5N18lR4eIo9zB10wXtqk1m0ZnT/view'::text),
  ('402-pad-6-rickets', 'https://t.me/rxflowinfographics/210'::text, 'https://t.me/rxflowinfographics/329'::text, 'https://drive.google.com/file/d/1BGqawI3yNf1f2VnKRzWB1I0DE7ufNbhT/view'::text, 'https://drive.google.com/file/d/1_PGOzrJnSGK5e7OTqTbOyxmPJjO65Pu0/view'::text),
  ('402-ped-chd-intro', 'https://t.me/rxflowinfographics/196'::text, 'https://t.me/rxflowinfographics/330'::text, 'https://drive.google.com/file/d/1ioAy_kg4Kcv47IAfZqzeDkpTSm8cBolW/view'::text, null::text),
  ('402-ped-chd-shunts', 'https://t.me/rxflowinfographics/197'::text, 'https://t.me/rxflowinfographics/331'::text, 'https://drive.google.com/file/d/1ioAy_kg4Kcv47IAfZqzeDkpTSm8cBolW/view'::text, null::text),
  ('402-gyn-1-anatomy', 'https://t.me/rxflowinfographics/174'::text, 'https://t.me/rxflowinfographics/318'::text, 'https://drive.google.com/file/d/1_Ebh11MckKws6YAJX9AeeDaX_YWC2Nzj/view'::text, 'https://drive.google.com/file/d/1u1bMCaGnXBiW5tb6180Mn0WMvhKKa4XA/view'::text),
  ('402-gyn-2-early-bleeding', 'https://t.me/rxflowinfographics/175'::text, 'https://t.me/rxflowinfographics/319'::text, 'https://drive.google.com/file/d/16qCIK_XtFGZhMMfZbotBonMUnb84ebOz/view'::text, 'https://drive.google.com/file/d/1-xrPnPAmWkcgBmoRPa0wqWthVC4x8ex5/view'::text),
  ('402-gyn-3-ectopic', 'https://t.me/rxflowinfographics/176'::text, 'https://t.me/rxflowinfographics/87'::text, 'https://drive.google.com/file/d/1__MDeCkyROG5ucsRugDyLOdWe7ovMwFJ/view'::text, 'https://drive.google.com/file/d/1GWXg0zUrt6D-b1mnHdAvc17P2l8M6_wA/view'::text),
  ('402-gyn-4-mole', 'https://t.me/rxflowinfographics/177'::text, 'https://t.me/rxflowinfographics/85'::text, 'https://drive.google.com/file/d/1o7mX9_vqJj5zsTT-BhxjcTB1MFiudK5-/view'::text, 'https://drive.google.com/file/d/19DLX-zedY4lv7htQiQVkEcsd5eQLPToO/view'::text),
  ('402-gyn-5-antepartum', 'https://t.me/rxflowinfographics/144'::text, 'https://t.me/rxflowinfographics/320'::text, 'https://drive.google.com/file/d/1ipEu4jEZyE-GXJp3eN-s9_ZbJqyM-la5/view'::text, 'https://drive.google.com/file/d/1r2el6Fy6kfyJXDPo2hvbiZEHuoPFLj-r/view'::text),
  ('402-gyn-6-amenorrhea', 'https://t.me/rxflowinfographics/141'::text, 'https://t.me/rxflowinfographics/321'::text, 'https://drive.google.com/file/d/1pEfyf14TwLiBEkyiVICmdWIb1pEOjzR3/view'::text, 'https://drive.google.com/file/d/1NT5RJQFG_eRbQUVUUHHodaKLinz7b937/view'::text),
  ('402-gyn-aub', ''::text, 'https://t.me/rxflowinfographics/323'::text, null::text, null::text),
  ('402-gyn-menstrual-cycle', 'https://t.me/rxflowinfographics/142'::text, 'https://t.me/rxflowinfographics/322'::text, 'https://drive.google.com/file/d/1OoqSguqyGB1fPi8MwfP6YrmML5hYT0YF/view'::text, null::text),
  ('402-sur-2-cervical-disc', ''::text, 'https://t.me/rxflowinfographics/317'::text, 'https://drive.google.com/drive/folders/1lilP59Q9PuEoqDf6uSfnkZ7JPTpVqaXZ'::text, null::text),
  ('402-sur-2-head-trauma-1', 'https://t.me/rxflowinfographics/128'::text, 'https://t.me/rxflowinfographics/314'::text, 'https://drive.google.com/file/d/1o6C1Mro1f7gXrXdXy7Kl9S5swl39x0Mb/view'::text, null::text),
  ('402-sur-2-head-trauma-2', 'https://t.me/rxflowinfographics/132'::text, 'https://t.me/rxflowinfographics/315'::text, 'https://drive.google.com/drive/folders/10cHqDN6V7MOFvIA9qaRZyfUdfRkUMZcX'::text, null::text),
  ('402-sur-2-lumbar-disc', 'https://t.me/rxflowinfographics/131'::text, 'https://t.me/rxflowinfographics/316'::text, 'https://drive.google.com/file/d/12libD1pC2EMBM-s7-6eV9FzvIzXVtipr/view'::text, null::text),
  ('402-rad-cns-intro', 'https://t.me/rxflowinfographics/88'::text, 'https://t.me/rxflowinfographics/307'::text, 'https://drive.google.com/file/d/1k68azopfh87Djph6W--hQHpxmhwxGCYN/view'::text, null::text),
  ('402-rad-nuclear', 'https://t.me/rxflowinfographics/89'::text, 'https://t.me/rxflowinfographics/308'::text, 'https://drive.google.com/file/d/1Eb_g-Wb01tTvri1hNmdN3L7vNVJ0zwhA/view'::text, null::text)
) as v(id, sheet, rec, sheet_url, audio_url)
where t.id = v.id
  and t.semester = '402'
  and coalesce(t.telegram_sheet_url,'') = v.sheet
  and coalesce(t.telegram_url,'') = v.rec;
