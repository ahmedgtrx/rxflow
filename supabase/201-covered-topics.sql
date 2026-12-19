-- 201 covered topics for Fall 2026, taken from the batch's own Telegram.
--
-- Source: the pinned specification message in the "News" group of the Study 201
-- folder (https://t.me/News30th, owner Ibrahim Nasef). It lists, subject by
-- subject, what the university has specified for the 201 final, with book pages
-- for anatomy. Midterm items that the message says also count in the final are
-- stored with exam_scope 'both'; everything else is 'final'.
--
-- 68 topics: Cardiovascular 22, Haemopoietic and Immunity 25, Respiratory 21.
-- Metabolism (Biochemistry MET201) is left out on purpose: the pinned message
-- says that subject is still waiting for the department's list.
--
-- Each topic carries the id of a lecture in the same module and subject, so the
-- Library files it under the right module.
--
-- Links are per post, never the group. sheet_url is the exact message that holds
-- that topic's lecture file; audio_url is the exact message that holds its
-- recording. 62 rows have a lecture post, 19 have a recording. The six
-- Physiology CVS rows with no lecture post are the ones the group never posted a
-- deck for: its PDFs topic stops at lecture 3. Those rows keep audio_url where a
-- recording exists and no sheet_url.
--
-- The twelve anatomy rows all point at the department book post, the only place
-- that subject's material is posted; their note carries the page range.
--
-- Nothing here runs by itself: apply it by hand, after review.
begin;

insert into public.news_topics
  (id, semester, kind, subject_id, lecture_id, title, note, sheet_url, sheet_label,
   audio_url, telegram_url, position, exam_scope)
values
  ('201-cvs-anatomy-aortic-arch', '201', 'lecture', 'anatomy', '201-cvs-thorax-kasry-ainy-department-book-39caef2ed7', 'Aortic arch', 'Book pages 79-82 (Dr. Fawzy)', 'https://t.me/AnatomyCVS201/17', 'Lecture', null, null, 1, 'final'),
  ('201-cvs-anatomy-descending-aorta', '201', 'lecture', 'anatomy', '201-cvs-thorax-kasry-ainy-department-book-39caef2ed7', 'Descending aorta', 'Book pages 82-84 (Dr. Fawzy)', 'https://t.me/AnatomyCVS201/17', 'Lecture', null, null, 2, 'final'),
  ('201-cvs-anatomy-heart-blood-supply', '201', 'lecture', 'anatomy', '201-cvs-thorax-kasry-ainy-department-book-39caef2ed7', 'Heart blood supply', 'Book pages 71-75 (Dr. Fawzy)', 'https://t.me/AnatomyCVS201/17', 'Lecture', null, null, 3, 'final'),
  ('201-cvs-anatomy-conducting-system-of-the-heart', '201', 'lecture', 'anatomy', '201-cvs-thorax-kasry-ainy-department-book-39caef2ed7', 'Conducting system of the heart', 'Book pages 76-77 (Dr. Fawzy)', 'https://t.me/AnatomyCVS201/17', 'Lecture', null, null, 4, 'final'),
  ('201-cvs-anatomy-esophagus', '201', 'lecture', 'anatomy', '201-cvs-thorax-kasry-ainy-department-book-39caef2ed7', 'Esophagus', 'Book pages 92-94 (Dr. Fawzy)', 'https://t.me/AnatomyCVS201/17', 'Lecture', null, null, 5, 'final'),
  ('201-cvs-anatomy-fetal-circulation-and-septa-development-of-the-heart', '201', 'lecture', 'anatomy', '201-cvs-thorax-kasry-ainy-department-book-39caef2ed7', 'Fetal circulation and septa development of the heart', 'Taught from its own file, not the book', 'https://t.me/AnatomyCVS201/17', 'Lecture', null, null, 6, 'final'),
  ('201-cvs-histology-histology-of-cardiac-wall', '201', 'lecture', 'histology', '201-cvs-histology-1-histology-of-cardiac-wall-5b0c90c6', 'Histology of cardiac wall', 'Midterm content that also counts in the final', 'https://t.me/HistologyCVS201/18', 'Lecture', null, null, 1, 'both'),
  ('201-cvs-histology-arteries', '201', 'lecture', 'histology', '201-cvs-histology-2-arteries-e5dd1d43', 'Arteries', null, 'https://t.me/HistologyCVS201/51', 'Lecture', null, null, 2, 'final'),
  ('201-cvs-histology-capillaries-sinusoids-shunts-and-veins', '201', 'lecture', 'histology', '201-cvs-histology-3-capillaries-sinusoids-shunts-veins-3a2cb954', 'Capillaries, sinusoids, shunts and veins', null, 'https://t.me/HistologyCVS201/52', 'Lecture', null, null, 3, 'final'),
  ('201-cvs-microbiology-cardiovascular-bacterial-infections', '201', 'lecture', 'microbiology', '201-cvs-microbiology-cardiovascular-bacterial-infections-3b6c9a5e', 'Cardiovascular bacterial infections', null, 'https://t.me/MicrobiologyCVS201/15', 'Lecture', null, null, 1, 'final'),
  ('201-cvs-pathology-cvs-2', '201', 'lecture', 'pathology', '201-cvs-pathology-cvs-2-dr-nafessa-pptx-e8ec4c60', 'CVS 2', null, 'https://t.me/PathologyCVS201/40', 'Lecture', null, null, 1, 'final'),
  ('201-cvs-pharmacology-heart-failure', '201', 'lecture', 'pharmacology', '201-cvs-pharmacology-2-heart-failure-drugs-d6b0f87a', 'Heart failure', null, 'https://t.me/PharmacologyCVS201/22', 'Lecture', null, null, 1, 'final'),
  ('201-cvs-pharmacology-hypertension', '201', 'lecture', 'pharmacology', '201-cvs-pharmacology-3-hypertension-drugs-c2addec5', 'Hypertension', null, 'https://t.me/PharmacologyCVS201/39', 'Lecture', null, null, 2, 'final'),
  ('201-cvs-pharmacology-hyperlipidemia', '201', 'lecture', 'pharmacology', '201-cvs-pharmacology-5-hyperlipidemia-drugs-9c3095a7', 'Hyperlipidemia', null, 'https://t.me/PharmacologyCVS201/50', 'Lecture', null, null, 3, 'final'),
  ('201-cvs-pharmacology-arrhythmia', '201', 'lecture', 'pharmacology', '201-cvs-pharmacology-4-arrhythmia-c0823645', 'Arrhythmia', null, 'https://t.me/PharmacologyCVS201/51', 'Lecture', null, null, 4, 'final'),
  ('201-cvs-physiology-cardiac-cycle', '201', 'lecture', 'physiology', '201-cvs-physiology-4-cardiac-cycle-6b19d05f', 'Cardiac cycle', null, null, null, 'https://t.me/PhysiologyCVS201/57', null, 1, 'final'),
  ('201-cvs-physiology-cardiac-output', '201', 'lecture', 'physiology', '201-cvs-physiology-3-cardiac-output-b310406c', 'Cardiac output', null, 'https://t.me/PhysiologyCVS201/47', 'Lecture', 'https://t.me/PhysiologyCVS201/51', null, 2, 'final'),
  ('201-cvs-physiology-mechanisms-that-help-venous-return-against-the-effect-of-gravity', '201', 'lecture', 'physiology', '201-cvs-physiology-4-cop-and-vr-0443de44', 'Mechanisms that help venous return against the effect of gravity', null, null, null, 'https://t.me/PhysiologyCVS201/57', null, 3, 'final'),
  ('201-cvs-physiology-control-of-the-diameter-of-arterioles-peripheral-resistance', '201', 'lecture', 'physiology', '201-cvs-physiology-5-blood-flow-f4456701', 'Control of the diameter of arterioles (peripheral resistance)', null, null, null, 'https://t.me/PhysiologyCVS201/69', null, 4, 'final'),
  ('201-cvs-physiology-regulation-of-abp-and-shock', '201', 'lecture', 'physiology', '201-cvs-physiology-6-blood-pressure-f7d870bd', 'Regulation of ABP and shock', 'Shock is covered in the shock lecture', null, null, 'https://t.me/PhysiologyCVS201/76', null, 5, 'final'),
  ('201-cvs-physiology-capillary-circulation-and-edema', '201', 'lecture', 'physiology', '201-cvs-physiology-7-capillary-circulation-9de60b54', 'Capillary circulation and edema', null, null, null, null, null, 6, 'final'),
  ('201-cvs-physiology-coronary-and-pulmonary-circulation', '201', 'lecture', 'physiology', '201-cvs-physiology-9-coronary-and-pulmonary-circulation-f1aba2f5', 'Coronary and pulmonary circulation', null, null, null, null, null, 7, 'final'),
  ('201-him-histology-blood-rbcs', '201', 'lecture', 'histology', '201-him-histology-1-rbcs-131faa48', 'Blood: RBCs', 'Midterm content that also counts in the final', 'https://t.me/HistologyHIM201/10', 'Lecture', null, null, 1, 'both'),
  ('201-him-histology-blood-leucocytes', '201', 'lecture', 'histology', '201-him-histology-2-blood-leucocytes-05e33ae9', 'Blood: leucocytes', 'Midterm content that also counts in the final', 'https://t.me/HistologyHIM201/22', 'Lecture', null, null, 2, 'both'),
  ('201-him-histology-platelets-and-bone-marrow', '201', 'lecture', 'histology', '201-him-histology-3-platelets-bone-marrow-76e0e6e5', 'Platelets and bone marrow', 'Midterm content that also counts in the final', 'https://t.me/HistologyHIM201/34', 'Lecture', null, null, 3, 'both'),
  ('201-him-histology-haemopoiesis', '201', 'lecture', 'histology', '201-him-histology-4-haemopoiesis-0eafbbb1', 'Haemopoiesis', null, 'https://t.me/HistologyHIM201/48', 'Lecture', 'https://t.me/HistologyHIM201/35', null, 4, 'final'),
  ('201-him-histology-lymphatic-system-i', '201', 'lecture', 'histology', '201-him-histology-lec-5-the-lymphatic-system-lymph-node-spleen-6c68ffeb', 'Lymphatic system I', null, 'https://t.me/HistologyHIM201/79', 'Lecture', null, null, 5, 'final'),
  ('201-him-histology-lymphatic-system-ii', '201', 'lecture', 'histology', '201-him-histology-thymus-tonsils-and-macrophage-system-3820eca8', 'Lymphatic system II', null, 'https://t.me/HistologyHIM201/83', 'Lecture', 'https://t.me/HistologyHIM201/85', null, 6, 'final'),
  ('201-him-histology-lymphatic-system-iii', '201', 'lecture', 'histology', '201-him-histology-lec-7-the-lymphatic-system-iii-lymph-vessels-84a4e0e7', 'Lymphatic system III', null, 'https://t.me/HistologyHIM201/146', 'Lecture', 'https://t.me/HistologyHIM201/86', null, 7, 'final'),
  ('201-him-microbiology-cellular-immune-response-to-bacterial-and-viral-infection', '201', 'lecture', 'microbiology', '201-him-cell-mediated-immunity-immunity-to-microbes-6ff8d2a5b5', 'Cellular immune response to bacterial and viral infection', null, 'https://t.me/MicrobiologyHIM201/42', 'Lecture', 'https://t.me/MicrobiologyHIM201/43', null, 1, 'final'),
  ('201-him-microbiology-hypersensitivity', '201', 'lecture', 'microbiology', '201-him-microbiology-chapter-3-cell-mediated-i-r-chapter-6-hypersensitivity-2025-1c9ff112', 'Hypersensitivity', null, 'https://t.me/MicrobiologyHIM201/47', 'Lecture', 'https://t.me/MicrobiologyHIM201/48', null, 2, 'final'),
  ('201-him-microbiology-tumor-immunology', '201', 'lecture', 'microbiology', '201-him-microbiology-chapter-8-tumor-immunology-2025-49933913', 'Tumor immunology', null, 'https://t.me/MicrobiologyHIM201/65', 'Lecture', 'https://t.me/MicrobiologyHIM201/77', null, 3, 'final'),
  ('201-him-microbiology-transplantation-immunology', '201', 'lecture', 'microbiology', '201-him-microbiology-chapter-7-transplantation-immunology-2025-4b8877d7', 'Transplantation immunology', null, 'https://t.me/MicrobiologyHIM201/65', 'Lecture', 'https://t.me/MicrobiologyHIM201/77', null, 4, 'final'),
  ('201-him-microbiology-autoimmune-diseases', '201', 'lecture', 'microbiology', '201-him-microbiology-chapter-9-autoimmunity-2025-938ebd83', 'Autoimmune diseases', null, 'https://t.me/MicrobiologyHIM201/47', 'Lecture', 'https://t.me/MicrobiologyHIM201/48', null, 5, 'final'),
  ('201-him-microbiology-immune-deficiency', '201', 'lecture', 'microbiology', '201-him-microbiology-chapter-10-immunodeficiency-2025-89042206', 'Immune deficiency', null, 'https://t.me/MicrobiologyHIM201/89', 'Lecture', 'https://t.me/MicrobiologyHIM201/78', null, 6, 'final'),
  ('201-him-microbiology-bacterial-blood-infections-plague-and-relapsing-fever', '201', 'lecture', 'microbiology', '201-him-microbiology-1-bacterial-infections-of-blood-plague-and-r-f-321624d3', 'Bacterial blood infections: plague and relapsing fever', null, 'https://t.me/MicrobiologyHIM201/18', 'Lecture', null, null, 7, 'final'),
  ('201-him-microbiology-viral-blood-infections', '201', 'lecture', 'microbiology', '201-him-microbiology-cmv-ebv-other-him-infections-2f4acc6c', 'Viral blood infections', null, 'https://t.me/MicrobiologyHIM201/73', 'Lecture', null, null, 8, 'final'),
  ('201-him-parasitology-schistosoma', '201', 'lecture', 'parasitology', '201-him-parasitology-2-wuchereria-bancrofti-44f74dd9', 'Schistosoma', 'The catalog files the Schistosoma deck under Histology, so this hangs on the parasitology lecture beside it. Midterm content that also counts in the final', 'https://t.me/ParasitologyHIM201/11', 'Lecture', null, null, 1, 'both'),
  ('201-him-parasitology-wuchereria', '201', 'lecture', 'parasitology', '201-him-parasitology-2-wuchereria-bancrofti-44f74dd9', 'Wuchereria', 'Midterm content that also counts in the final', 'https://t.me/ParasitologyHIM201/26', 'Lecture', null, null, 2, 'both'),
  ('201-him-parasitology-visceral-leishmaniasis', '201', 'lecture', 'parasitology', '201-him-parasitology-5-leishmania-b019bcd6', 'Visceral leishmaniasis', null, 'https://t.me/ParasitologyHIM201/78', 'Lecture', null, null, 3, 'final'),
  ('201-him-parasitology-toxoplasma-gondii', '201', 'lecture', 'parasitology', '201-him-parasitology-7-toxoplasma-gondii-f581b713', 'Toxoplasma gondii', null, 'https://t.me/ParasitologyHIM201/88', 'Lecture', null, null, 4, 'final'),
  ('201-him-parasitology-malaria', '201', 'lecture', 'parasitology', '201-him-parasitology-6-malaria-babesia-d83d2ab8', 'Malaria', null, 'https://t.me/ParasitologyHIM201/79', 'Lecture', null, null, 5, 'final'),
  ('201-him-parasitology-babesia', '201', 'lecture', 'parasitology', '201-him-parasitology-6-malaria-babesia-d83d2ab8', 'Babesia', null, 'https://t.me/ParasitologyHIM201/79', 'Lecture', null, null, 6, 'final'),
  ('201-him-pathology-lymphatic-system-2', '201', 'lecture', 'pathology', '201-him-pathology-lymphatic-system-2-pptx-1ad1eb57', 'Lymphatic system 2', null, 'https://t.me/PathologyHIM201/24', 'Lecture', null, null, 1, 'final'),
  ('201-him-pharmacology-antiplatelets', '201', 'lecture', 'pharmacology', '201-him-pharmacology-3-antiplatelets-a8ab5ed4', 'Antiplatelets', null, 'https://t.me/PharmacologyHIM201/54', 'Lecture', null, null, 1, 'final'),
  ('201-him-pharmacology-anemia-drugs', '201', 'lecture', 'pharmacology', '201-him-pharmacology-4-anemia-drugs-f4efd22a', 'Anemia drugs', null, 'https://t.me/PharmacologyHIM201/55', 'Lecture', null, null, 2, 'final'),
  ('201-him-pharmacology-antimalarial-drugs', '201', 'lecture', 'pharmacology', '201-him-pharmacology-5-anti-malarial-drugs-cf873683', 'Antimalarial drugs', null, 'https://t.me/PharmacologyHIM201/56', 'Lecture', null, null, 3, 'final'),
  ('201-res-anatomy-pleura', '201', 'lecture', 'anatomy', '201-res-thorax-kasry-ainy-department-book-39caef2ed7', 'Pleura', 'Book pages 41-43 (Dr. Fawzy)', 'https://t.me/AnatomyRES201/24', 'Lecture', null, null, 1, 'final'),
  ('201-res-anatomy-lung', '201', 'lecture', 'anatomy', '201-res-thorax-kasry-ainy-department-book-39caef2ed7', 'Lung', 'Book pages 44-52 (Dr. Fawzy)', 'https://t.me/AnatomyRES201/24', 'Lecture', null, null, 2, 'final'),
  ('201-res-anatomy-trachea-and-bronchi', '201', 'lecture', 'anatomy', '201-res-thorax-kasry-ainy-department-book-39caef2ed7', 'Trachea and bronchi', 'Book pages 89-92 (Dr. Fawzy)', 'https://t.me/AnatomyRES201/24', 'Lecture', null, null, 3, 'final'),
  ('201-res-anatomy-vagus-and-phrenic-nerves', '201', 'lecture', 'anatomy', '201-res-thorax-kasry-ainy-department-book-39caef2ed7', 'Vagus and phrenic nerves', 'Book pages 95-97 (Dr. Fawzy)', 'https://t.me/AnatomyRES201/24', 'Lecture', null, null, 4, 'final'),
  ('201-res-anatomy-sympathetic-chain', '201', 'lecture', 'anatomy', '201-res-thorax-kasry-ainy-department-book-39caef2ed7', 'Sympathetic chain', 'Book pages 98-99 (Dr. Fawzy)', 'https://t.me/AnatomyRES201/24', 'Lecture', null, null, 5, 'final'),
  ('201-res-anatomy-lymph-nodes', '201', 'lecture', 'anatomy', '201-res-thorax-kasry-ainy-department-book-39caef2ed7', 'Lymph nodes', 'Book pages 101-103 (Dr. Fawzy)', 'https://t.me/AnatomyRES201/24', 'Lecture', null, null, 6, 'final'),
  ('201-res-histology-introduction-and-nasal-cavity', '201', 'lecture', 'histology', '201-res-histology-1-introduction-and-nasal-cavity-8ec65a35', 'Introduction and nasal cavity', 'Midterm content that also counts in the final', 'https://t.me/HistologyRES201/12', 'Lecture', null, null, 1, 'both'),
  ('201-res-histology-pharynx-larynx-and-trachea', '201', 'lecture', 'histology', '201-res-histology-2-nasopharynx-larynx-and-bronchi-ppt-db7ac174', 'Pharynx, larynx and trachea', 'Midterm content that also counts in the final', 'https://t.me/HistologyRES201/40', 'Lecture', null, null, 2, 'both'),
  ('201-res-histology-bronchi', '201', 'lecture', 'histology', '201-res-histology-bronchi-6a440532', 'Bronchi', null, 'https://t.me/HistologyRES201/40', 'Lecture', 'https://t.me/HistologyRES201/33', null, 3, 'final'),
  ('201-res-histology-bronchioles-lung-and-pleura', '201', 'lecture', 'histology', '201-res-histology-4-bronchioles-lung-pleura-ppt-67c3efa6', 'Bronchioles, lung and pleura', null, 'https://t.me/HistologyRES201/34', 'Lecture', 'https://t.me/HistologyRES201/39', null, 4, 'final'),
  ('201-res-microbiology-tuberculosis-and-viral-infections', '201', 'lecture', 'microbiology', '201-res-microbiology-2-atypical-mycobacterium-fungal-rt-2025-f69cf3f6', 'Tuberculosis and viral infections', 'Mycobacterium is the TB lecture; viral infections sit in the respiratory viral lecture', 'https://t.me/MicrobiologyRES201/36', 'Lecture', null, null, 1, 'final'),
  ('201-res-pathology-respiratory-system-2', '201', 'lecture', 'pathology', '201-res-pathology-respiratory-2-9f4efcb3', 'Respiratory system 2', null, 'https://t.me/PathologyRES201/26', 'Lecture', null, null, 1, 'final'),
  ('201-res-parasitology-paragonimus', '201', 'lecture', 'parasitology', '201-res-parasitology-1-1-paragonimus-3f9636a6', 'Paragonimus', null, 'https://t.me/ParasitologyRES201/22', 'Lecture', null, null, 1, 'final'),
  ('201-res-pharmacology-bronchial-asthma', '201', 'lecture', 'pharmacology', '201-res-pharmacology-2-bronchial-asthma-aa3912a4', 'Bronchial asthma', null, 'https://t.me/PharmacologyRES201/22', 'Lecture', null, null, 1, 'final'),
  ('201-res-physiology-surfactant', '201', 'lecture', 'physiology', '201-res-physiology-2-surfactant-567b4127', 'Surfactant', null, 'https://t.me/PhysiologyRES201/12', 'Lecture', null, null, 1, 'final'),
  ('201-res-physiology-o2-hb-dissociation-curve', '201', 'lecture', 'physiology', '201-res-physiology-oxygen-transport-pptx-e79a2ae5', 'O2-Hb dissociation curve', null, 'https://t.me/PhysiologyRES201/28', 'Lecture', 'https://t.me/PhysiologyRES201/27', null, 2, 'final'),
  ('201-res-physiology-v-q-ratio', '201', 'lecture', 'physiology', '201-res-physiology-ventilation-perfusion-ratio-pptx-a5f31c5d', 'V/Q ratio', null, 'https://t.me/PhysiologyRES201/29', 'Lecture', null, null, 3, 'final'),
  ('201-res-physiology-control-of-respiration', '201', 'lecture', 'physiology', '201-res-physiology-control-of-respiration-pptx-92ae5980', 'Control of respiration', null, 'https://t.me/PhysiologyRES201/34', 'Lecture', null, null, 4, 'final'),
  ('201-res-physiology-regulation-of-respiration', '201', 'lecture', 'physiology', '201-res-physiology-non-chemical-regulation-pptx-7c2ca9d3', 'Regulation of respiration', null, 'https://t.me/PhysiologyRES201/34', 'Lecture', null, null, 5, 'final'),
  ('201-res-physiology-hypoxia', '201', 'lecture', 'physiology', '201-res-physiology-hypoxia-cyanosis-pptx-35f3fc81', 'Hypoxia', null, 'https://t.me/PhysiologyRES201/35', 'Lecture', 'https://t.me/PhysiologyRES201/38', null, 6, 'final'),
  ('201-res-physiology-cyanosis', '201', 'lecture', 'physiology', '201-res-physiology-hypoxia-cyanosis-pptx-35f3fc81', 'Cyanosis', null, 'https://t.me/PhysiologyRES201/35', 'Lecture', 'https://t.me/PhysiologyRES201/38', null, 7, 'final')
on conflict (id) do nothing;

commit;

-- Review after applying: 68 rows, 22 / 25 / 21 across the three modules,
-- 62 with a lecture post and 19 with a recording.
select
  case
    when lecture_id like '201-cvs-%' then 'Cardiovascular System'
    when lecture_id like '201-him-%' then 'Haemopoietic and Immunity Module'
    when lecture_id like '201-res-%' then 'Respiratory System'
    else 'other'
  end as module,
  count(*) as topics,
  count(sheet_url) as with_lecture,
  count(audio_url) as with_audio
from public.news_topics
where semester = '201' and id like '201-%'
group by 1
order by 1;
