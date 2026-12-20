-- 402 lecture rows -> Telegram posts (channel t.me/rxflowinfographics, semester 402 sections 360-367).
-- NOT APPLIED. Prepared 2026-12-20; decisions from main applied (geriatric 2 -> /228, last pt -> /266,
-- psych-mood -> /283 + /341; the Drive audio chip is cleared wherever a Telegram recording replaces it).
-- Replaces the Drive lecture link with the section's post link, adds the recording post where the section
-- lists one, and drops the Drive audio on those rows so a row never shows two audio chips.
update public.news_topics as t
set telegram_sheet_url = v.sheet,
    telegram_url = v.rec,
    sheet_url = case when v.sheet is not null then null else t.sheet_url end,
    audio_url = case when v.rec is not null then null else t.audio_url end,
    updated_at = now()
from (values
  ('402-admin-mxuhw91zzlfl', 'https://t.me/rxflowinfographics/266'::text, null::text),
  ('402-endo-1-acromegaly', 'https://t.me/rxflowinfographics/229'::text, 'https://t.me/rxflowinfographics/343'::text),
  ('402-ger-assessment-1', 'https://t.me/rxflowinfographics/82'::text, 'https://t.me/rxflowinfographics/83'::text),
  ('402-ger-assessment-2', 'https://t.me/rxflowinfographics/228'::text, null::text),
  ('402-med-endo-diabetes-1', 'https://t.me/rxflowinfographics/227'::text, 'https://t.me/rxflowinfographics/334'::text),
  ('402-admin-mxqcgklte93e', 'https://t.me/rxflowinfographics/275'::text, 'https://t.me/rxflowinfographics/338'::text),
  ('402-admin-mxuhur0s9ssl', null::text, 'https://t.me/rxflowinfographics/339'::text),
  ('402-endo-2-prolactin', 'https://t.me/rxflowinfographics/224'::text, 'https://t.me/rxflowinfographics/332'::text),
  ('402-endo-3-siadh', 'https://t.me/rxflowinfographics/226'::text, null::text),
  ('402-endo-4-diabetes-insipidus', 'https://t.me/rxflowinfographics/225'::text, 'https://t.me/rxflowinfographics/333'::text),
  ('402-neuro-1-hemiplegia', 'https://t.me/rxflowinfographics/275'::text, 'https://t.me/rxflowinfographics/338'::text),
  ('402-psych-anxiety-ocd', 'https://t.me/rxflowinfographics/278'::text, null::text),
  ('402-psych-history-mse', 'https://t.me/rxflowinfographics/281'::text, 'https://t.me/rxflowinfographics/340'::text),
  ('402-psych-mood', 'https://t.me/rxflowinfographics/283'::text, 'https://t.me/rxflowinfographics/341'::text),
  ('402-psych-old-age', 'https://t.me/rxflowinfographics/286'::text, null::text),
  ('402-admin-mxuhv94fedd3', 'https://t.me/rxflowinfographics/102'::text, 'https://t.me/rxflowinfographics/313'::text),
  ('402-sur-1-breast', 'https://t.me/rxflowinfographics/103'::text, 'https://t.me/rxflowinfographics/311'::text),
  ('402-sur-1-breast-cancer', 'https://t.me/rxflowinfographics/101'::text, 'https://t.me/rxflowinfographics/312'::text),
  ('402-sur-1-thyroid-1', 'https://t.me/rxflowinfographics/105'::text, 'https://t.me/rxflowinfographics/309'::text),
  ('402-sur-1-thyroid-2', 'https://t.me/rxflowinfographics/104'::text, 'https://t.me/rxflowinfographics/310'::text),
  ('402-pad-1-development', 'https://t.me/rxflowinfographics/193'::text, 'https://t.me/rxflowinfographics/324'::text),
  ('402-pad-2-growth-curves', 'https://t.me/rxflowinfographics/195'::text, 'https://t.me/rxflowinfographics/325'::text),
  ('402-pad-3-growth-disorders', 'https://t.me/rxflowinfographics/194'::text, 'https://t.me/rxflowinfographics/326'::text),
  ('402-pad-4-puberty', 'https://t.me/rxflowinfographics/190'::text, 'https://t.me/rxflowinfographics/327'::text),
  ('402-pad-5-nutrition', 'https://t.me/rxflowinfographics/192'::text, 'https://t.me/rxflowinfographics/328'::text),
  ('402-pad-6-rickets', 'https://t.me/rxflowinfographics/210'::text, 'https://t.me/rxflowinfographics/329'::text),
  ('402-ped-chd-intro', 'https://t.me/rxflowinfographics/196'::text, 'https://t.me/rxflowinfographics/330'::text),
  ('402-ped-chd-shunts', 'https://t.me/rxflowinfographics/197'::text, 'https://t.me/rxflowinfographics/331'::text),
  ('402-gyn-1-anatomy', 'https://t.me/rxflowinfographics/174'::text, 'https://t.me/rxflowinfographics/318'::text),
  ('402-gyn-2-early-bleeding', 'https://t.me/rxflowinfographics/175'::text, 'https://t.me/rxflowinfographics/319'::text),
  ('402-gyn-3-ectopic', 'https://t.me/rxflowinfographics/176'::text, 'https://t.me/rxflowinfographics/87'::text),
  ('402-gyn-4-mole', 'https://t.me/rxflowinfographics/177'::text, 'https://t.me/rxflowinfographics/85'::text),
  ('402-gyn-5-antepartum', 'https://t.me/rxflowinfographics/144'::text, 'https://t.me/rxflowinfographics/320'::text),
  ('402-gyn-6-amenorrhea', 'https://t.me/rxflowinfographics/141'::text, 'https://t.me/rxflowinfographics/321'::text),
  ('402-gyn-aub', null::text, 'https://t.me/rxflowinfographics/323'::text),
  ('402-gyn-menstrual-cycle', 'https://t.me/rxflowinfographics/142'::text, 'https://t.me/rxflowinfographics/322'::text),
  ('402-sur-2-cervical-disc', null::text, 'https://t.me/rxflowinfographics/317'::text),
  ('402-sur-2-head-trauma-1', 'https://t.me/rxflowinfographics/128'::text, 'https://t.me/rxflowinfographics/314'::text),
  ('402-sur-2-head-trauma-2', 'https://t.me/rxflowinfographics/132'::text, 'https://t.me/rxflowinfographics/315'::text),
  ('402-sur-2-lumbar-disc', 'https://t.me/rxflowinfographics/131'::text, 'https://t.me/rxflowinfographics/316'::text),
  ('402-rad-cns-intro', 'https://t.me/rxflowinfographics/88'::text, 'https://t.me/rxflowinfographics/307'::text),
  ('402-rad-nuclear', 'https://t.me/rxflowinfographics/89'::text, 'https://t.me/rxflowinfographics/308'::text)
) as v(id, sheet, rec)
where t.id = v.id
  and t.semester = '402'
  and t.kind = 'lecture'
  and t.telegram_sheet_url is null
  and t.telegram_url is null
returning t.id, t.title, t.telegram_sheet_url, t.telegram_url, t.sheet_url, t.audio_url;
