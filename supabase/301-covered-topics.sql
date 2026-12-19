-- 301 covered topics for Fall 2026, taken from the batch's own 301 folder.
--
-- Source: the "301 Medicine (Theoretical pdfs+Practical pdfs+ MCQ+Books)" folder
-- (https://drive.google.com/drive/folders/1ALv9erChWT_GcW1b_ui6pplOgUcEsCt-).
-- Two of its documents are the university's own specification:
--   [5] Important/Topics/Midterm Specifications/301 MIDTERM SYLLABUS FALL
--       2026/2027.pdf, the 29MEDmust syllabus page for each module, which
--       names the subjects, the marks and the lecture count per subject and
--       lists the topics under each one;
--   [5] Important/Topics/Final Specifications/Microbiology.pdf, the department's
--       final paper for URS 301 / REP 301 / CNS 301-2, signed by the head of
--       department.
-- Midterm syllabus topics are stored with exam_scope 'midterm'; the eight
-- microbiology final-specification topics are 'final'. No other subject has a
-- final specification in the folder, so nothing else is marked 'final'.
--
-- 66 topics: URS 301 18, CNS 301-1 14, CNS 301-2 19, REP 301 15. Across
-- subjects: anatomy 17, physiology 12, histology 8, pharmacology 8,
-- pathology 5, microbiology 14, parasitology 2. CNS-2 physiology is stored
-- under the catalog's own subject id 'hyphy'.
--
-- Each topic carries the id of a lecture in the same module and subject, so the
-- Library files it under the right module. Where the syllabus names a topic the
-- catalog has no lecture for, the topic rides on the lecture it is taught in and
-- its note says so: the URS ureter deck, the CNS-1 nervous-tissue and ganglia
-- decks, and the URS pathology stones and tumours block.
--
-- Links are per lecture, never the folder. sheet_url is the Drive deck for that
-- topic, so it opens in the site's own preview; where a topic has no deck of its
-- own it points at the lecture that carries it and the note says so. audio_url
-- is set only where the folder holds a recording of that lecture: the two
-- parasitology records. Rows with no recording have no audio_url rather than a
-- link to something else.
--
-- Not covered here: PCD and Ethics are modules of the semester with lectures in
-- the catalog, but the midterm syllabus says nothing about them and the folder
-- holds no specification for either. The weekly determination files (W1 to W11)
-- list what was taught day by day; they are a record of coverage, not a
-- specification, and are not used here.
--
-- Nothing here runs by itself: apply it by hand, after review.
begin;

insert into public.news_topics
 (id, semester, kind, subject_id, lecture_id, title, note, sheet_url, sheet_label,
 audio_url, telegram_url, position, exam_scope)
values
 ('301-urs-anatomy-kidneys-and-its-embryology', '301', 'lecture', 'anatomy', '301-urs-anatomy-kidneys-embryology-50065deb', 'Kidneys and its embryology', 'The syllabus draws this block from the batch deck, not a department book', 'https://drive.google.com/file/d/1cLZEjj-_rS8Qf15jbsUGdJ1PrwlN-IIF/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-urs-anatomy-ureter-and-its-embryology', '301', 'lecture', 'anatomy', '301-urs-anatomy-kidneys-embryology-50065deb', 'Ureter and its embryology', 'No ureter lecture in the catalog; the deck is in the folder beside the kidney one', 'https://drive.google.com/file/d/1L1PuDOl-atQ23xSdl3s65VYZJPEuouCO/view', 'Lecture', null, null, 2, 'midterm'),
 ('301-urs-anatomy-posterior-abdominal-wall', '301', 'lecture', 'anatomy', '301-urs-anatomy-posterior-abdominal-wall-7f4b6a46', 'Posterior abdominal wall', null, 'https://drive.google.com/file/d/1SGZwRyfq_g1czbeYEDliUPu8zkZ4_CMp/view', 'Lecture', null, null, 3, 'midterm'),
 ('301-urs-physiology-kidney', '301', 'lecture', 'physiology', '301-urs-physiology-midterm-01-introduction-to-renal-physiology', 'Kidney', null, 'https://drive.google.com/file/d/1mLhQD5bk77kMcGXMO7MowVa5QheTzomD/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-urs-physiology-gfr', '301', 'lecture', 'physiology', '301-urs-physiology-midterm-02-renal-blood-flow-and-glomerular-filtration', 'GFR', null, 'https://drive.google.com/file/d/1bXq-r6uohUe0qHz-_D8Q8IZJwSlFOzcZ/view', 'Lecture', null, null, 2, 'midterm'),
 ('301-urs-physiology-tubular-function', '301', 'lecture', 'physiology', '301-urs-physiology-final-05-functions-of-nephron-tubular-segments', 'Tubular function', null, 'https://drive.google.com/file/d/1aFHFIvVo7m_yj7NpzYTP0nQSTnP8-jyo/view', 'Lecture', null, null, 3, 'midterm'),
 ('301-urs-physiology-glucose-reabsorption', '301', 'lecture', 'physiology', '301-urs-physiology-final-05-functions-of-nephron-tubular-segments', 'Glucose reabsorption', 'Taught inside the tubular function lecture', 'https://drive.google.com/file/d/1aFHFIvVo7m_yj7NpzYTP0nQSTnP8-jyo/view', 'Lecture', null, null, 4, 'midterm'),
 ('301-urs-histology-kidney-histology', '301', 'lecture', 'histology', '301-urs-junqueira-histology-urs-37ea4dd1ef', 'Kidney histology', 'The catalog files URS histology under the Junqueira book lecture', 'https://drive.google.com/file/d/1M8fPipnMYP2gzMZcI20ZZaaJ421hS6wg/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-urs-histology-podocyte-and-blood-renal-barrier', '301', 'lecture', 'histology', '301-urs-junqueira-histology-urs-37ea4dd1ef', 'Podocyte and blood-renal barrier', null, 'https://drive.google.com/file/d/1YiPmEjXhpYdp_01WZznaZ-51hsXaiTsI/view', 'Lecture', null, null, 2, 'midterm'),
 ('301-urs-histology-pct-and-dct', '301', 'lecture', 'histology', '301-urs-junqueira-histology-urs-37ea4dd1ef', 'PCT and DCT', null, 'https://drive.google.com/file/d/1YiPmEjXhpYdp_01WZznaZ-51hsXaiTsI/view', 'Lecture', null, null, 3, 'midterm'),
 ('301-urs-histology-mesangial-cells', '301', 'lecture', 'histology', '301-urs-junqueira-histology-urs-37ea4dd1ef', 'Mesangial cells', null, 'https://drive.google.com/file/d/1M8fPipnMYP2gzMZcI20ZZaaJ421hS6wg/view', 'Lecture', null, null, 4, 'midterm'),
 ('301-urs-pathology-pyelonephritis-and-hydronephrosis', '301', 'lecture', 'pathology', '301-urs-kidney-1-2-midterm-dr-ragaa-midterm-e59c59f5ea', 'Pyelonephritis and hydronephrosis', 'Marked self study in the syllabus', 'https://drive.google.com/file/d/1TV6nHrJDJmVNmkXmvwDkZexHdpVkn7Xy/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-urs-pathology-nephritic-and-nephrotic-syndrome', '301', 'lecture', 'pathology', '301-urs-kidney-1-2-midterm-dr-ragaa-midterm-e59c59f5ea', 'Nephritic and nephrotic syndrome', null, 'https://drive.google.com/file/d/1TV6nHrJDJmVNmkXmvwDkZexHdpVkn7Xy/view', 'Lecture', null, null, 2, 'midterm'),
 ('301-urs-pathology-renal-stones-renal-cell-carcinoma-and-nephroblastoma', '301', 'lecture', 'pathology', '301-urs-kidney-1-2-midterm-dr-ragaa-midterm-e59c59f5ea', 'Renal stones, renal cell carcinoma and nephroblastoma', 'The catalog has one URS pathology lecture; this block rides on it', 'https://drive.google.com/file/d/1TV6nHrJDJmVNmkXmvwDkZexHdpVkn7Xy/view', 'Lecture', null, null, 3, 'midterm'),
 ('301-urs-pharmacology-loop-diuretics', '301', 'lecture', 'pharmacology', '301-urs-loop-diuretics-thiazide-diuretics-a55bc4b41f', 'Loop diuretics', null, 'https://drive.google.com/file/d/1Fob9Cr3r23GPGFFYGw8kW1TuA39TpYLl/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-urs-pharmacology-thiazide-diuretics', '301', 'lecture', 'pharmacology', '301-urs-loop-diuretics-thiazide-diuretics-a55bc4b41f', 'Thiazide diuretics', null, 'https://drive.google.com/file/d/1Fob9Cr3r23GPGFFYGw8kW1TuA39TpYLl/view', 'Lecture', null, null, 2, 'midterm'),
 ('301-urs-microbiology-bacterial-uti', '301', 'lecture', 'microbiology', '301-urs-bacterial-urinary-system-infections-fall-2026-3125a7474b', 'Bacterial UTI', null, 'https://drive.google.com/file/d/1aRAfhAxDSv7NyGPK-3zJIWI4NyvIGn1O/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-urs-microbiology-fungal-and-viral-infections-of-the-urinary-system', '301', 'lecture', 'microbiology', '301-urs-viral-urinary-system-infections-5df09a8889', 'Fungal and viral infections of the urinary system', 'Department final specification', 'https://drive.google.com/file/d/1I1WY5zLfp3TFm9JsP88ISJb4WW29iBYm/view', 'Lecture', null, null, 2, 'final'),
 ('301-cns-1-anatomy-spinal-cord', '301', 'lecture', 'anatomy', '301-cns-1-anatomy-01-nervous-system-and-spinal-nerves', 'Spinal cord', 'Blood supply of the spinal cord and cauda equina. The syllabus bases the anatomy block on the first 10 pages of Dr. Fotna''s handout', 'https://drive.google.com/file/d/1PMWsIHEvQXuf_C8FW0Ff9cernyUSx-fa/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-cns-1-anatomy-brainstem', '301', 'lecture', 'anatomy', '301-cns-1-anatomy-01-nervous-system-and-spinal-nerves', 'Brainstem', 'Origins of cranial nerves, medulla oblongata, pons, midbrain and interpeduncular fossa', 'https://drive.google.com/file/d/1PMWsIHEvQXuf_C8FW0Ff9cernyUSx-fa/view', 'Lecture', null, null, 2, 'midterm'),
 ('301-cns-1-anatomy-diencephalon', '301', 'lecture', 'anatomy', '301-cns-1-anatomy-02-brain-stem-and-diencephalon', 'Diencephalon', null, 'https://drive.google.com/file/d/1fDQfDuU8qZS3B2ZLEqXhO16paUSzsEe3/view', 'Lecture', null, null, 3, 'midterm'),
 ('301-cns-1-anatomy-cerebellum', '301', 'lecture', 'anatomy', '301-cns-1-anatomy-02-brain-stem-and-diencephalon', 'Cerebellum', null, 'https://drive.google.com/file/d/1fDQfDuU8qZS3B2ZLEqXhO16paUSzsEe3/view', 'Lecture', null, null, 4, 'midterm'),
 ('301-cns-1-anatomy-corpus-callosum', '301', 'lecture', 'anatomy', '301-cns-1-anatomy-03-corpus-callosum-and-ventricles', 'Corpus callosum', null, 'https://drive.google.com/file/d/1g72ZJEDoOuU4tyOEN4ZbEkUDnD-agpKF/view', 'Lecture', null, null, 5, 'midterm'),
 ('301-cns-1-anatomy-fourth-ventricle', '301', 'lecture', 'anatomy', '301-cns-1-anatomy-03-corpus-callosum-and-ventricles', 'Fourth ventricle', null, 'https://drive.google.com/file/d/1g72ZJEDoOuU4tyOEN4ZbEkUDnD-agpKF/view', 'Lecture', null, null, 6, 'midterm'),
 ('301-cns-1-anatomy-internal-capsule', '301', 'lecture', 'anatomy', '301-cns-1-anatomy-03-corpus-callosum-and-ventricles', 'Internal capsule', null, 'https://drive.google.com/file/d/1g72ZJEDoOuU4tyOEN4ZbEkUDnD-agpKF/view', 'Lecture', null, null, 7, 'midterm'),
 ('301-cns-1-anatomy-basal-ganglia', '301', 'lecture', 'anatomy', '301-cns-1-anatomy-04-basal-ganglia-and-cerebrospinal-fluid', 'Basal ganglia', null, 'https://drive.google.com/file/d/1jlinvXyBOHXEy2Pc9-lKGpoHvkNEg4IY/view', 'Lecture', null, null, 8, 'midterm'),
 ('301-cns-1-anatomy-lateral-ventricle', '301', 'lecture', 'anatomy', '301-cns-1-anatomy-04-basal-ganglia-and-cerebrospinal-fluid', 'Lateral ventricle', null, 'https://drive.google.com/file/d/1jlinvXyBOHXEy2Pc9-lKGpoHvkNEg4IY/view', 'Lecture', null, null, 9, 'midterm'),
 ('301-cns-1-anatomy-csf', '301', 'lecture', 'anatomy', '301-cns-1-anatomy-04-basal-ganglia-and-cerebrospinal-fluid', 'CSF', null, 'https://drive.google.com/file/d/1jlinvXyBOHXEy2Pc9-lKGpoHvkNEg4IY/view', 'Lecture', null, null, 10, 'midterm'),
 ('301-cns-1-anatomy-blood-supply-of-the-brain', '301', 'lecture', 'anatomy', '301-cns-1-anatomy-05-arterial-supply-of-the-brain', 'Blood supply of the brain', null, 'https://drive.google.com/file/d/1bNTctwXMSUrP2xpYP91DDDj_cHGfQiqn/view', 'Lecture', null, null, 11, 'midterm'),
 ('301-cns-1-histology-nervous-tissue', '301', 'lecture', 'histology', '301-cns-1-histology-02-nerve-endings', 'Nervous tissue', 'The catalog has no separate nervous-tissue lecture; it hangs on the first CNS-1 histology lecture', 'https://drive.google.com/file/d/1MwQkMGpeTPQlXLOhIFEmwftCC2Vls6sP/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-cns-1-histology-ganglia-and-neuroglia', '301', 'lecture', 'histology', '301-cns-1-histology-02-nerve-endings', 'Ganglia and neuroglia', null, 'https://drive.google.com/file/d/1hrSJKiMY_PSMTmZ4u0bLkfrE_EwFy_UN/view', 'Lecture', null, null, 2, 'midterm'),
 ('301-cns-1-histology-types-of-synapses-and-types-of-receptors', '301', 'lecture', 'histology', '301-cns-1-histology-02-nerve-endings', 'Types of synapses and types of receptors', 'Nerve endings', 'https://drive.google.com/file/d/1DN0ym-mLA_W0V8C0ZLVaHHz9-fgvPFEo/view', 'Lecture', null, null, 3, 'midterm'),
 ('301-cns-2-hyphy-synaptic-transmission', '301', 'lecture', 'hyphy', '301-cns-2-hyphy-04-synaptic-transmission', 'Synaptic transmission', null, 'https://drive.google.com/file/d/1lm2OYD0k8kxfimVlOGrJXALG3UAMXEbK/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-cns-2-hyphy-sensory-system', '301', 'lecture', 'hyphy', '301-cns-2-hyphy-05-somatic-sensations', 'Sensory system', null, 'https://drive.google.com/file/d/1VXeIDEyCoN5dMkGCfyR37qGliNYnKoLU/view', 'Lecture', null, null, 2, 'midterm'),
 ('301-cns-2-hyphy-pain-sensation-and-sensory-lesions', '301', 'lecture', 'hyphy', '301-cns-2-hyphy-06-pain', 'Pain sensation and sensory lesions', null, 'https://drive.google.com/file/d/163JY2LS_03FZkjCoyKyRQYBrvygfCMLN/view', 'Lecture', null, null, 3, 'midterm'),
 ('301-cns-2-hyphy-vision-part-1', '301', 'lecture', 'hyphy', '301-cns-2-hyphy-12-special-senses', 'Vision part 1', null, 'https://drive.google.com/file/d/1bNvxHh3leOCSttJtQ7rupGRhLP7ytewx/view', 'Lecture', null, null, 4, 'midterm'),
 ('301-cns-2-hyphy-vision-part-2', '301', 'lecture', 'hyphy', '301-cns-2-hyphy-12-special-senses', 'Vision part 2', null, 'https://drive.google.com/file/d/1dS3M-PYCmLt1C1pfnb8SQyuqYO-1m7gW/view', 'Lecture', null, null, 5, 'midterm'),
 ('301-cns-2-pharmacology-narcotic-analgesics', '301', 'lecture', 'pharmacology', '301-cns-2-pharmacology-19-opioid-analgesics', 'Narcotic analgesics', null, 'https://drive.google.com/file/d/1fQH7eWjy1tCNMgoqRYiZvtg4YOa8RZSn/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-cns-2-pharmacology-local-anesthetics', '301', 'lecture', 'pharmacology', '301-cns-2-pharmacology-20-local-anesthetics', 'Local anesthetics', null, 'https://drive.google.com/file/d/1y4kE3yPTTJOsiHslT2Dm5NWo1tx_n0kr/view', 'Lecture', null, null, 2, 'midterm'),
 ('301-cns-2-pharmacology-intravenous-anesthetics', '301', 'lecture', 'pharmacology', '301-cns-2-pharmacology-21-intravenous-anesthetics', 'Intravenous anesthetics', null, 'https://drive.google.com/file/d/1ws7bXHB375DTUzQ8JXSJARqzZCIAtiSO/view', 'Lecture', null, null, 3, 'midterm'),
 ('301-cns-2-pharmacology-general-anesthetics', '301', 'lecture', 'pharmacology', '301-cns-2-pharmacology-22-general-anesthetics', 'General anesthetics', null, 'https://drive.google.com/file/d/1OP0puQapsYTQPqkse_cXVbUcpGl_Y3_Z/view', 'Lecture', null, null, 4, 'midterm'),
 ('301-cns-2-pathology-meningitis-hydrocephalus-and-brain-abscess', '301', 'lecture', 'pathology', '301-cns-2-pathology-28-meningitis-and-brain-abscess', 'Meningitis, hydrocephalus and brain abscess', null, 'https://drive.google.com/file/d/1aq5GLG3tv2j6aaUpQamTcbl1ce5lcrj_/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-cns-2-microbiology-bacterial-and-fungal-causes-of-meningitis', '301', 'lecture', 'microbiology', '301-cns-2-microbiology-13-bacterial-and-fungal-cns-infections', 'Bacterial and fungal causes of meningitis', 'Neisseria meningitidis, Streptococcus agalactiae, listeriosis and Cryptococcus neoformans are examined inside this lecture', 'https://drive.google.com/file/d/1qB_P1Uq5O1DzVJSyUDCfGsOBgPEo0Z8z/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-cns-2-microbiology-brain-abscess', '301', 'lecture', 'microbiology', '301-cns-2-microbiology-15-brain-abscess', 'Brain abscess', null, 'https://drive.google.com/file/d/1HIenmcDUGdSBmWRot_C6efzxPGm7oWRa/view', 'Lecture', null, null, 2, 'midterm'),
 ('301-cns-2-microbiology-tetanus-and-botulism', '301', 'lecture', 'microbiology', '301-cns-2-microbiology-14-neurotoxin-mediated-infections-and-leprosy', 'Tetanus and botulism', 'No deck of its own in the folder; taught inside the bacterial and fungal lecture', 'https://drive.google.com/file/d/1qB_P1Uq5O1DzVJSyUDCfGsOBgPEo0Z8z/view', 'Lecture', null, null, 3, 'midterm'),
 ('301-cns-2-parasitology-naegleria-fowleri-acanthamoeba-and-balamuthia', '301', 'lecture', 'parasitology', '301-cns-2-parasitology-29-pathogenic-free-living-amoebae', 'Naegleria fowleri, Acanthamoeba and Balamuthia', null, 'https://drive.google.com/file/d/1InlSSS2F9oiULzYv9cuUR3dK11u4DOk0/view', 'Lecture', 'https://drive.google.com/file/d/1KdxM7cNz0iKtLt8STwkeb3Crlg1BYib9/view', null, 1, 'midterm'),
 ('301-cns-2-microbiology-csf-results-in-bacterial-fungal-and-viral-meningitis', '301', 'lecture', 'microbiology', '301-cns-2-microbiology-13-bacterial-and-fungal-cns-infections', 'CSF results in bacterial, fungal and viral meningitis', 'Department final specification', 'https://drive.google.com/file/d/1qB_P1Uq5O1DzVJSyUDCfGsOBgPEo0Z8z/view', 'Lecture', null, null, 4, 'final'),
 ('301-cns-2-microbiology-leprosy', '301', 'lecture', 'microbiology', '301-cns-2-microbiology-14-neurotoxin-mediated-infections-and-leprosy', 'Leprosy', 'Department final specification', 'https://drive.google.com/file/d/1qB_P1Uq5O1DzVJSyUDCfGsOBgPEo0Z8z/view', 'Lecture', null, null, 5, 'final'),
 ('301-cns-2-microbiology-viral-diseases-of-the-central-nervous-system', '301', 'lecture', 'microbiology', '301-cns-2-microbiology-16-viral-cns-infections', 'Viral diseases of the central nervous system', 'Poliomyelitis, rabies, echoviruses, arboviral encephalitis and chronic CNS viral infections. Department final specification', 'https://drive.google.com/file/d/1NykO0N8phTnDV6zRNShDKUchLy93lX9r/view', 'Lecture', null, null, 6, 'final'),
 ('301-cns-2-microbiology-prion-diseases', '301', 'lecture', 'microbiology', '301-cns-2-microbiology-16-viral-cns-infections', 'Prion diseases', 'Department final specification', 'https://drive.google.com/file/d/1OIkjyBNzcRd3aYVInyt5w7nlS2IFVbcs/view', 'Lecture', null, null, 7, 'final'),
 ('301-cns-2-microbiology-microbial-infections-of-the-special-sensory-system', '301', 'lecture', 'microbiology', '301-cns-2-microbiology-18-special-sensory-system-infections', 'Microbial infections of the special sensory system', 'Department final specification', 'https://drive.google.com/file/d/1jwz-1Rq_EShGf9oDgYaBuYGKb3xHEZJX/view', 'Lecture', null, null, 8, 'final'),
 ('301-rep-physiology-sex-differentiation', '301', 'lecture', 'physiology', '301-rep-physiology-sex-differentiation', 'Sex differentiation', 'General considerations, development of the reproductive system, male and female genital sex differentiation, external genitalia', 'https://drive.google.com/file/d/1LyIioUcoAnCi5_dvsuah_opySVS7MNtk/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-rep-physiology-puberty', '301', 'lecture', 'physiology', '301-rep-physiology-puberty', 'Puberty', 'Extremes of reproductive functions, physical changes, stages of genital development and hair distribution, theories and control of puberty, abnormal puberty', 'https://drive.google.com/file/d/1a-ksRDuNVnft2zgozx5Qeb6ZDqXC8VLD/view', 'Lecture', null, null, 2, 'midterm'),
 ('301-rep-physiology-male-reproductive-system', '301', 'lecture', 'physiology', '301-rep-physiology-male-reproductive-system', 'Male reproductive system', 'Testis, blood-testis barrier, secondary sex organs, spermatogenesis, male sexual act and semen', 'https://drive.google.com/file/d/1eE28MgR343Gemcy070VXR7hlkVgaB6n8/view', 'Lecture', null, null, 3, 'midterm'),
 ('301-rep-anatomy-male-genital-system', '301', 'lecture', 'anatomy', '301-rep-anatomy-wwtlapfw', 'Male genital system', 'The second male genital deck is in the folder beside this one', 'https://drive.google.com/file/d/1E8CLWtTj7zs3abw8Pk062158WwTlapFW/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-rep-anatomy-prostate-gland-and-penis', '301', 'lecture', 'anatomy', '301-rep-anatomy-wojhcjiq', 'Prostate gland and penis', null, 'https://drive.google.com/file/d/1WJi5Xr5NN5_NyBclb1g8JKRbwOJhcJIQ/view', 'Lecture', null, null, 2, 'midterm'),
 ('301-rep-anatomy-embryology-of-testes', '301', 'lecture', 'anatomy', '301-rep-anatomy-rkvguz9s', 'Embryology of testes', null, 'https://drive.google.com/file/d/1JG4qHERsNjCDbn-rnkvJZRkZRKvguZ9s/view', 'Lecture', null, null, 3, 'midterm'),
 ('301-rep-histology-male-reproductive-system', '301', 'lecture', 'histology', '301-rep-histology-junqueira-chapter-21-male', 'Male reproductive system', 'The whole male reproductive system: testis, spermatogenesis, duct system and secondary sex glands', 'https://drive.google.com/file/d/1Z-yBhEbOtvNeqIL0_XpWES0UYH82PlDI/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-rep-pathology-breast-and-cervix', '301', 'lecture', 'pathology', '301-rep-pathology-gvbefhvp', 'Breast and cervix', null, 'https://drive.google.com/file/d/1TbQi1BAnMtWt0BlnKj4MeEmLgvbeFHVP/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-rep-pharmacology-drug-therapy-of-bph', '301', 'lecture', 'pharmacology', '301-rep-pharmacology-09ioxtsg', 'Drug therapy of BPH', null, 'https://drive.google.com/file/d/1ObeziauSdT22NX0zX0ajo9_F09ioXTsG/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-rep-pharmacology-drug-therapy-of-prostate-cancer', '301', 'lecture', 'pharmacology', '301-rep-pharmacology-8rbjh6cy', 'Drug therapy of prostate cancer', null, 'https://drive.google.com/file/d/1vATW5UzMuux_UnsFdr2hqTzp8RBJH6CY/view', 'Lecture', null, null, 2, 'midterm'),
 ('301-rep-microbiology-bacterial-and-fungal-infections', '301', 'lecture', 'microbiology', '301-rep-microbiology-t38hdznk', 'Bacterial and fungal infections', 'Non-venereal diseases of the reproductive system are examined with this lecture', 'https://drive.google.com/file/d/1xknzrAKisAYijtCtbgJV9eZ3t38HDznk/view', 'Lecture', null, null, 1, 'midterm'),
 ('301-rep-microbiology-sexually-transmitted-bacterial-diseases', '301', 'lecture', 'microbiology', '301-rep-microbiology-oes-da1e', 'Sexually transmitted bacterial diseases', 'Neisseria gonorrhoeae, Chlamydia trachomatis, lymphogranuloma venereum, PID, syphilis, chancroid and donovanosis', 'https://drive.google.com/file/d/1nSYv0sWutRmB0WY55IjkNG5hOes-dA1e/view', 'Lecture', null, null, 2, 'midterm'),
 ('301-rep-parasitology-trichomonas-vaginalis', '301', 'lecture', 'parasitology', '301-rep-parasitology-qi787jsm', 'Trichomonas vaginalis', null, 'https://drive.google.com/file/d/1vHEm5KOMQtkXo_Hms8C9xq7qI787jsM/view', 'Lecture', 'https://drive.google.com/file/d/1HDZeI3oZniHqktfD_bmp0McuhrcWW0Um/view', null, 1, 'midterm'),
 ('301-rep-microbiology-viral-diseases-of-the-genital-system', '301', 'lecture', 'microbiology', '301-rep-microbiology-7pmayzpr', 'Viral diseases of the genital system', 'HSV, HPV and molluscum contagiosum. Department final specification', 'https://drive.google.com/file/d/1ZHijZiBJTD6jCwqX5SsoY7NHn_kFg68T/view', 'Lecture', null, null, 3, 'final'),
 ('301-rep-microbiology-neonatal-infections', '301', 'lecture', 'microbiology', '301-rep-microbiology-xvdcqihi', 'Neonatal infections', 'Transplacental and intrapartum infections, congenital CMV, syphilis, rubella and Zika. Department final specification', 'https://drive.google.com/file/d/1uoLm6uIhiuuO5BFegW55cVTRRxWfIBtP/view', 'Lecture', null, null, 4, 'final')
on conflict (id) do nothing;

commit;

-- Review after applying: 66 rows, 18 / 14 / 19 / 15 across the four modules,
-- 58 midterm and 8 final, 66 with a lecture deck and 2 with a recording.
select
 case
 when lecture_id like '301-urs-%' then 'URS 301'
 when lecture_id like '301-cns-1-%' then 'CNS 301-1'
 when lecture_id like '301-cns-2-%' then 'CNS 301-2'
 when lecture_id like '301-rep-%' then 'REP 301'
 else 'other'
 end as module,
 exam_scope,
 count(*) as topics,
 count(sheet_url) as with_deck,
 count(audio_url) as with_audio
from public.news_topics
where semester = '301' and id like '301-%'
group by 1, 2
order by 1, 2;
