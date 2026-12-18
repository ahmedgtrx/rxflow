-- The 401 recordings that belong to a covered topic, matched by lecture number and
-- title to the topic the class filed that lecture under. A topic carries one audio
-- link, so a recording that covers two topics is set on both (Chest L4 covers
-- bronchial asthma part 2 and COPD; the R1 practicals cover history taking and
-- symptomatology together). A topic with no matching recording keeps a null
-- audio_url.
--
-- news_topics.audio_url already exists (it came with the first admin schema and
-- the row mapper already reads and writes it), so this is a data change only: no
-- column is added, no policy or grant changes.
-- Rollback: supabase/rollback/401-topic-audio-links-rollback.sql

update public.news_topics as t
set audio_url = v.audio_url, updated_at = now()
from (values
  ('401-cardio-osce-w2-history-taking', 'https://drive.google.com/file/d/13Zkbjg4BVQKNkS1iju0IdG1L202ZkX6V/view'),
  ('401-cardio-osce-w2-symptomatology', 'https://drive.google.com/file/d/13Zkbjg4BVQKNkS1iju0IdG1L202ZkX6V/view'),
  ('401-cardio-osce-w3-pulse', 'https://drive.google.com/file/d/1Q0disgNnbFynF8AGDPZMqULn2Z3AcOSd/view'),
  ('401-cardio-osce-w4-general-examination-and-pulse', 'https://drive.google.com/file/d/1DOXP79bVs7afYVTr6rNd6pYodxDUUDW3/view'),
  ('401-cardio-w1-symptomatology-of-heart-disease', 'https://drive.google.com/file/d/135ze5tGFhsveQyisyj-l_oiFDd-wS0nw/view'),
  ('401-cardio-w2-ischemic-heart-diseases', 'https://drive.google.com/file/d/1J-6FisqEmm3y_5BNF7qcrOL8nYrC2kUm/view'),
  ('401-cardio-w3-acute-coronary-syndrome', 'https://drive.google.com/file/d/18Xa2wO5TYYoSSfv0OGum6J7HZCll08Td/view'),
  ('401-cardio-w4-pulmonary-embolism', 'https://drive.google.com/file/d/1AvilFnMAcgv-x8GVfvI7yzRX5-S-UygX/view'),
  ('401-chest-osce-w2-history-taking', 'https://drive.google.com/file/d/1r_zF8jBkUkmUbl7JMyBxysAiOdSGLabY/view'),
  ('401-chest-osce-w2-symptomatology', 'https://drive.google.com/file/d/1r_zF8jBkUkmUbl7JMyBxysAiOdSGLabY/view'),
  ('401-chest-w1-symptomatology-and-cough', 'https://drive.google.com/file/d/1ElAK-uCSlgmRKPLxP0N9or8owTp5dP99/view'),
  ('401-chest-w2-pulmonary-function-tests', 'https://drive.google.com/file/d/1Xo1Tj3bZT_I0YOQ64IiKPwwOTbZ0ZTos/view'),
  ('401-chest-w3-bronchial-asthma-and-airway-disease', 'https://drive.google.com/file/d/1SdDyB_jc_lMjs9PCSjMMGpyY3_chuK_g/view'),
  ('401-chest-w4-bronchial-asthma-part-2', 'https://drive.google.com/file/d/1UUx2pNWLnRfnyn3jTu73fxzc4fv09fKW/view'),
  ('401-chest-w4-copd', 'https://drive.google.com/file/d/1UUx2pNWLnRfnyn3jTu73fxzc4fv09fKW/view'),
  ('401-obg-osce-w2-history-taking', 'https://drive.google.com/file/d/1H9SrDRzlr2_OQNB2mJgYiTePjKSTBr15/view'),
  ('401-obg-osce-w3-fertilization-and-implantation', 'https://drive.google.com/file/d/1C1SE3N1EXmnSRFsBVaU5V7bUNOpinfh_/view'),
  ('401-obg-osce-w4-diagnosis-of-pregnancy', 'https://drive.google.com/file/d/1_hKtD_ww93gsz41qwzRZfW1BEqeHkAvr/view'),
  ('401-obg-w1-anatomy-of-pelvic-floor-and-fgt', 'https://drive.google.com/file/d/1uRsijJUN7gEUu28DmSLzTL5lPvdidUy3/view'),
  ('401-obg-w1-bleeding-in-early-pregnancy', 'https://drive.google.com/file/d/1R8GsvybpPvqNO_h8YtN-5JZ7eMLy9Rvn/view'),
  ('401-obg-w2-ectopic-pregnancy', 'https://drive.google.com/file/d/1th2Zu_MTzaYSG7HMGKXssGiKYaKA8Rx9/view'),
  ('401-obg-w2-gestational-trophoblastic-disease', 'https://drive.google.com/file/d/1z4u7iUqzJ0NgnTHpyobBa1-68Usy-Yya/view'),
  ('401-obg-w3-amenorrhoea', 'https://drive.google.com/file/d/15BZ7uO4bdhhWnIt-izy3qfGgSQ6xGmBP/view'),
  ('401-obg-w3-antepartum-haemorrhage', 'https://drive.google.com/file/d/1ck4IwfELSghbaU-r1SkU1z73ehIueZ2X/view'),
  ('401-obg-w4-abnormal-uterine-bleeding', 'https://drive.google.com/file/d/1lsVDVkYjlCIHeiioKQo-EyL_EefwTuzH/view'),
  ('401-obg-w4-embryology-and-menstrual-cycle', 'https://drive.google.com/file/d/1MtuoOs_QBXBRZH509MQJYunF3vd8ABr_/view'),
  ('401-ped-osce-w2-history-taking', 'https://drive.google.com/file/d/1MUZ0OBju8kUpXG8w1Gu3fVfIxgIqENv8/view'),
  ('401-ped-osce-w4-local-cardiac-examination', 'https://drive.google.com/file/d/1-7dQ9jfNiHVuVgpcTa0dt_4TFk9pFVdF/view'),
  ('401-ped-w1-child-development-hearing-and-vision', 'https://drive.google.com/file/d/1LlIU4HDAMyP7Kad6qoAGMXLldz2c7hrG/view'),
  ('401-ped-w1-growth-and-development', 'https://drive.google.com/file/d/1HZosLtz-BkygQdCS7CsejJVtYJVJOkly/view'),
  ('401-ped-w3-nutrition-and-feeding', 'https://drive.google.com/file/d/1fbNuEhUpS8ntaKoEgg2q3O7q7G-f93tL/view'),
  ('401-ped-w3-rickets', 'https://drive.google.com/file/d/12BN_s6of_kBWGl2CmXH_6Y5QEC51pClx/view'),
  ('401-ped-w4-congenital-heart-disease-and-heart-failure', 'https://drive.google.com/file/d/1cF8T23bmCqHE6D5f2UVXq_KWgfJOWzZt/view'),
  ('401-sur-osce-w2-history-taking', 'https://drive.google.com/file/d/1HZaJ8gdqyjSu_tLjPRhCbJ8huZOeYxES/view'),
  ('401-sur-osce-w3-swellings', 'https://drive.google.com/file/d/18P5g4knc4HtF7NbKnZTGnBgt7b1ypbfk/view'),
  ('401-sur-w2-burns', 'https://drive.google.com/file/d/1wrpkaxP2gXluuVfKhf3zgVN4kZxhjoiE/view'),
  ('401-sur-w3-shock', 'https://drive.google.com/file/d/1POE2TP7Lj0ksWw3hoEOu8RE18NzGgrFG/view'),
  ('401-sur-w4-metabolic-response-to-trauma', 'https://drive.google.com/file/d/1CiK9OKaMONnW1N65e4J2xUgVp8QGGiee/view')
) as v(id, audio_url)
where t.id = v.id and t.semester = '401';
