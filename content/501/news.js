// What the News page and each module's coverage tracker show for Semester 501:
// the topics the class has covered so far, week by week, taken from the class's
// weekly reports (Weeks 1-4, November-December 2026).
//
// A topic carries the subject it was taught under and, where a matching lecture
// exists in the 501 library, that lecture's id, so the module page files the
// topic under the right section and the student can jump straight to it. A topic
// with no matching lecture carries its own id as `lectureId`, the same convention
// the 402 bulletin uses for an unlinked topic.
//
// Page numbers are the ones the weekly reports gave, kept in the note so a
// student can find the reading. This is plain data: the admin screen writes the
// same shape into the news_topics table.

window.newsDataBySemester ??= {};
window.newsDataBySemester["501"] = {
  semester: "501",
  subjects: [
    { id: "genetics", title: "Genetics" },
    { id: "immunology", title: "Immunology" },
    { id: "rheumatology", title: "Rheumatology" },
    { id: "obgyn", title: "Obstetrics & Gynecology" },
    { id: "orthopedics", title: "Orthopedics" },
    { id: "pediatrics", title: "Pediatrics" },
    { id: "rehabilitation", title: "Rehabilitation" },
    { id: "general-surgery", title: "General Surgery" },
    { id: "vascular-surgery", title: "Vascular Surgery" },
  ],
  topics: [
    {
      id: "501-rheum-w1-osteoarthritis",
      kind: "lecture",
      lectureId: "501-med501-crystal-arthritis-osteoarthritis-49u9vo",
      subjectId: "rheumatology",
      title: "Osteoarthritis",
      note: "Week 1 · Rheumatology",
      sheetUrl: "https://drive.google.com/file/d/1OAEOEhId4a958VmC206fPn2Po_ee4o9f/view",
      sheetLabel: "Lecture",
      telegramUrl: "https://t.me/c/1815963794/2123"
    },
    {
      id: "501-rheum-w1-gout",
      kind: "lecture",
      lectureId: "501-med501-crystal-arthritis-osteoarthritis-49u9vo",
      subjectId: "rheumatology",
      title: "Gout",
      note: "Week 1 · Rheumatology",
      sheetUrl: "https://drive.google.com/file/d/1jqmgSoC4lMN75Aej2G_8MsE5cModu7hB/view",
      sheetLabel: "Lecture",
      telegramUrl: "https://t.me/c/1815963794/2123"
    },
    {
      id: "501-gen-w1-chromosomal-abnormalities",
      kind: "lecture",
      lectureId: "501-gen501-genetics-1-pediatric-genetics-ntuody",
      subjectId: "genetics",
      title: "Chromosomal abnormalities",
      note: "Week 1 · Genetics · pp. 126-130",
      sheetUrl: "https://drive.google.com/file/d/1gdbf-kQ0B8nOR26_0JQu2n1L6X7zIl6f/view",
      sheetLabel: "Book"
    },
    {
      id: "501-gyn-w1-menopause",
      kind: "lecture",
      lectureId: "501-gyn501-obgyn-midterm-lectures-al-kasr-pm8zyl",
      subjectId: "obgyn",
      title: "Menopause",
      note: "Week 1 · Obstetrics & Gynecology",
      sheetUrl: "https://drive.google.com/file/d/1yA9AAyHWL2A1mvTYCRztDqF3IYkHbnBQ/view",
      sheetLabel: "Book",
      telegramUrl: "https://t.me/c/1815963794/2110"
    },
    {
      id: "501-gyn-w1-pre-eclampsia-eclampsia",
      kind: "lecture",
      lectureId: "501-gyn501-obgyn-midterm-lectures-al-kasr-pm8zyl",
      subjectId: "obgyn",
      title: "Pre-eclampsia and eclampsia",
      note: "Week 1 · Obstetrics & Gynecology",
      sheetUrl: "https://drive.google.com/file/d/1G4d-Tz5687w4Ej06I7CSYGY_II7aMBCu/view",
      sheetLabel: "Lecture",
      telegramUrl: "https://t.me/c/1815963794/2114"
    },
    {
      id: "501-pad-w1-cerebral-palsy",
      kind: "lecture",
      lectureId: "501-ped501-illustrated-textbook-of-paediatrics-6th-edition-h2xjax",
      subjectId: "pediatrics",
      title: "Cerebral palsy",
      note: "Week 1 · Pediatrics · pp. 56-60",
      sheetUrl: "https://drive.google.com/file/d/1waEwH26naqGVB4bTzNFRLnVvn0wRmFId/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-pad-w1-hydrocephalus",
      kind: "lecture",
      lectureId: "501-ped501-illustrated-textbook-of-paediatrics-6th-edition-h2xjax",
      subjectId: "pediatrics",
      title: "Hydrocephalus",
      note: "Week 1 · Pediatrics · pp. 520-522",
      sheetUrl: "https://drive.google.com/file/d/1waEwH26naqGVB4bTzNFRLnVvn0wRmFId/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-pad-w1-meningitis-encephalitis",
      kind: "lecture",
      lectureId: "501-ped501-illustrated-textbook-of-paediatrics-6th-edition-h2xjax",
      subjectId: "pediatrics",
      title: "Meningitis and encephalitis",
      note: "Week 1 · Pediatrics",
      sheetUrl: "https://drive.google.com/file/d/1DB99x6inkZt4zoftE6PhLa11Ri2MMUqp/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-pad-w1-autism-adhd",
      kind: "lecture",
      lectureId: "501-ped501-illustrated-textbook-of-paediatrics-6th-edition-h2xjax",
      subjectId: "pediatrics",
      title: "Autism and ADHD",
      note: "Week 1 · Pediatrics",
      sheetUrl: "https://drive.google.com/file/d/1DB99x6inkZt4zoftE6PhLa11Ri2MMUqp/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-orth-w1-trauma",
      kind: "lecture",
      lectureId: "501-ort501-handbook-for-orthopedic-surgery-trauma-management-vuxmho",
      subjectId: "orthopedics",
      title: "Trauma",
      note: "Week 1 · Orthopedics",
      sheetUrl: "https://drive.google.com/file/d/17YWDNgNpuFqE6sGdhw-wapVFtIjwBqkw/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-vasc-w1-basic-endovascular-techniques",
      kind: "lecture",
      lectureId: "501-sur501-basic-endovascular-techniques-na2heq",
      subjectId: "vascular-surgery",
      title: "Basic endovascular techniques",
      note: "Week 1 · Vascular Surgery · PDF 1 & 2",
      sheetUrl: "https://drive.google.com/file/d/19KvdOT_B859VGJT8MA6SKChk6WxSYxHm/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-vasc-w1-evaluation-of-vascular-patients",
      kind: "lecture",
      lectureId: "501-sur501-vascular-laboratory-fxyweo",
      subjectId: "vascular-surgery",
      title: "Evaluation of vascular patients",
      note: "Week 1 · Vascular Surgery",
      sheetUrl: "https://drive.google.com/file/d/1UmW5MRF7DsEqR45D9Zpn63Zw0FUSw0Vg/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-rheum-w2-ra-adult-still",
      kind: "lecture",
      lectureId: "501-med501-rheumatoid-arthritis-adult-onset-still-disease-hcuvty",
      subjectId: "rheumatology",
      title: "Rheumatoid arthritis and adult-onset Still disease",
      note: "Week 2 · Rheumatology",
      sheetUrl: "https://drive.google.com/drive/folders/1qjjvc-TiVHmDfo7t9aonCJsFYVCKaZlT",
      sheetLabel: "Folder",
      telegramUrl: "https://t.me/c/1815963794/2125"
    },
    {
      id: "501-gen-w2-patterns-of-inheritance",
      kind: "lecture",
      lectureId: "501-gen501-genetics-lissauer-chapter-extract-nov-22-hxtapi",
      subjectId: "genetics",
      title: "Patterns of inheritance (AD, AR, X-linked, mitochondrial, imprinting)",
      note: "Week 2 · Genetics · pp. 131-136",
      sheetUrl: "https://drive.google.com/file/d/1gdbf-kQ0B8nOR26_0JQu2n1L6X7zIl6f/view",
      sheetLabel: "Book"
    },
    {
      id: "501-gyn-w2-contracted-pelvis-cpd",
      kind: "lecture",
      lectureId: "501-gyn501-obgyn-midterm-lectures-al-kasr-pm8zyl",
      subjectId: "obgyn",
      title: "Contracted pelvis and CPD",
      note: "Week 2 · Obstetrics & Gynecology",
      sheetUrl: "https://drive.google.com/file/d/1FEPYpG4UgT5L9yyrjxP1--ckd17oewMC/view",
      sheetLabel: "Book"
    },
    {
      id: "501-gyn-w2-infertility",
      kind: "lecture",
      lectureId: "501-gyn501-obgyn-midterm-lectures-al-kasr-pm8zyl",
      subjectId: "obgyn",
      title: "Infertility",
      note: "Week 2 · Obstetrics & Gynecology",
      sheetUrl: "https://drive.google.com/file/d/1G0QBbnESj7kgGvYwW5WpYuLmTP7q0F0D/view",
      sheetLabel: "Lecture",
      telegramUrl: "https://t.me/c/1815963794/2118"
    },
    {
      id: "501-gyn-w2-malpresentation-occipito-posterior",
      kind: "lecture",
      lectureId: "501-gyn501-obgyn-midterm-lectures-al-kasr-pm8zyl",
      subjectId: "obgyn",
      title: "Malpresentations: occipito-posterior",
      note: "Week 2 · Obstetrics & Gynecology",
      sheetUrl: "https://drive.google.com/file/d/1FEPYpG4UgT5L9yyrjxP1--ckd17oewMC/view",
      sheetLabel: "Book"
    },
    {
      id: "501-pad-w2-epilepsy",
      kind: "lecture",
      lectureId: "501-ped501-illustrated-textbook-of-paediatrics-6th-edition-h2xjax",
      subjectId: "pediatrics",
      title: "Epilepsy",
      note: "Week 2 · Pediatrics · pp. 505-512",
      sheetUrl: "https://drive.google.com/file/d/1t8JOlmkcEMe1RsknZJBLTR2KKBARPULo/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-pad-w2-lmnl",
      kind: "lecture",
      lectureId: "501-ped501-illustrated-textbook-of-paediatrics-6th-edition-h2xjax",
      subjectId: "pediatrics",
      title: "Lower motor neuron lesion (LMNL)",
      note: "Week 2 · Pediatrics · pp. 513-516",
      sheetUrl: "https://drive.google.com/file/d/1ZEE6UzBO4gI58gpBpfxZgzxnLu2lZQTL/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-pad-w2-floppy-infant",
      kind: "lecture",
      lectureId: "501-ped501-illustrated-textbook-of-paediatrics-6th-edition-h2xjax",
      subjectId: "pediatrics",
      title: "Floppy infant",
      note: "Week 2 · Pediatrics · pp. 517-518",
      sheetUrl: "https://drive.google.com/file/d/1UmqKCTo32kwPVxmW5LjhyXwqBCBpbgUU/view",
      sheetLabel: "Book"
    },
    {
      id: "501-orth-w2-injury-of-ul-part-1",
      kind: "lecture",
      lectureId: "501-ort501-upper-limb-fractures-injuries-xxmx7u",
      subjectId: "orthopedics",
      title: "Injury of the upper limb, part 1",
      note: "Week 2 · Orthopedics",
      sheetUrl: "https://drive.google.com/file/d/1co1wbKQW_R2kmjMgcPluGn8J4kV9RFWR/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-vasc-w2-acute-limb-ischemia",
      kind: "lecture",
      lectureId: "501-sur501-acute-limb-ischemia-pmqgl6",
      subjectId: "vascular-surgery",
      title: "Acute limb ischemia",
      note: "Week 2 · Vascular Surgery",
      sheetUrl: "https://drive.google.com/file/d/1lH1yt0feXj0_x2_RmBGU0m62hp06U5bp/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-vasc-w2-vascular-trauma",
      kind: "lecture",
      lectureId: "501-sur501-vascular-trauma-uqvxpf",
      subjectId: "vascular-surgery",
      title: "Vascular trauma",
      note: "Week 2 · Vascular Surgery",
      sheetUrl: "https://drive.google.com/file/d/1OvncO5Jznmm_wgL0qRbk3BUj-nBVVKN_/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-reh-w2-introduction",
      kind: "lecture",
      lectureId: "501-reh501-introduction-to-rehabilitation-a2kdhc",
      subjectId: "rehabilitation",
      title: "Introduction to rehabilitation",
      note: "Week 2 · Rehabilitation"
    },
    {
      id: "501-rheum-w3-sle",
      kind: "lecture",
      lectureId: "501-med501-systemic-lupus-erythematosus-antiphospholipid-syndrome-9mmksl",
      subjectId: "rheumatology",
      title: "Systemic lupus erythematosus (SLE)",
      note: "Week 3 · Rheumatology",
      sheetUrl: "https://drive.google.com/file/d/1ShQqqGBDh7UF1GgW3BRUebR-PI65XfNM/view",
      sheetLabel: "Lecture",
      telegramUrl: "https://t.me/c/1815963794/2132"
    },
    {
      id: "501-rheum-w3-aps",
      kind: "lecture",
      lectureId: "501-med501-systemic-lupus-erythematosus-antiphospholipid-syndrome-9mmksl",
      subjectId: "rheumatology",
      title: "Antiphospholipid syndrome (APS)",
      note: "Week 3 · Rheumatology",
      sheetUrl: "https://drive.google.com/file/d/1-8N06faS4kQDQXPTMpc07tTp3DTgonzH/view",
      sheetLabel: "Lecture",
      telegramUrl: "https://t.me/c/1815963794/2132"
    },
    {
      id: "501-gen-w3-multifactorial-polygenic",
      kind: "lecture",
      lectureId: "501-gen501-genetics-2-pediatric-genetics-xfch6i",
      subjectId: "genetics",
      title: "Multifactorial and polygenic inheritance",
      note: "Week 3 · Genetics · pp. 137-140",
      sheetUrl: "https://drive.google.com/file/d/1gdbf-kQ0B8nOR26_0JQu2n1L6X7zIl6f/view",
      sheetLabel: "Book"
    },
    {
      id: "501-gen-w3-epigenetics",
      kind: "lecture",
      lectureId: "501-gen501-epigenetics-f3qg3a",
      subjectId: "genetics",
      title: "Epigenetics",
      note: "Week 3 · Genetics",
      sheetUrl: "https://drive.google.com/file/d/1gdbf-kQ0B8nOR26_0JQu2n1L6X7zIl6f/view",
      sheetLabel: "Book"
    },
    {
      id: "501-gen-w3-dysmorphology",
      kind: "lecture",
      lectureId: "501-gen501-genetics-3-pediatric-genetics-bb3dvc",
      subjectId: "genetics",
      title: "Dysmorphology",
      note: "Week 3 · Genetics",
      sheetUrl: "https://drive.google.com/file/d/1gdbf-kQ0B8nOR26_0JQu2n1L6X7zIl6f/view",
      sheetLabel: "Book"
    },
    {
      id: "501-gen-w3-syndrome-diagnosis-investigations",
      kind: "lecture",
      lectureId: "501-gen501-genetics-lissauer-chapter-extract-dec-6-vgfm1t",
      subjectId: "genetics",
      title: "Syndrome diagnosis and genetic investigations",
      note: "Week 3 · Genetics",
      sheetUrl: "https://drive.google.com/file/d/1gdbf-kQ0B8nOR26_0JQu2n1L6X7zIl6f/view",
      sheetLabel: "Book"
    },
    {
      id: "501-gyn-w3-abnormal-puerperium-pph",
      kind: "lecture",
      lectureId: "501-gyn501-obgyn-midterm-lectures-al-kasr-pm8zyl",
      subjectId: "obgyn",
      title: "Abnormal puerperium and postpartum hemorrhage",
      note: "Week 3 · Obstetrics & Gynecology · Obs 2025 pp. 155-158 / 124-128 · Obs 2026 pp. 133-136 / 109-113",
      sheetUrl: "https://drive.google.com/file/d/1xJc1DIyLLBkHu2M9IE8zYpNMuCA5_Ffu/view",
      sheetLabel: "Lecture",
      telegramUrl: "https://t.me/c/1815963794/2128"
    },
    {
      id: "501-gyn-w3-abnormal-labour",
      kind: "lecture",
      lectureId: "501-gyn501-obgyn-midterm-lectures-al-kasr-pm8zyl",
      subjectId: "obgyn",
      title: "Abnormal labour (abnormal uterine action)",
      note: "Week 3 · Obstetrics & Gynecology · Obs 2025 pp. 111-116 · Obs 2026 pp. 97-102",
      sheetUrl: "https://drive.google.com/file/d/1IWDv73OzbaSq40powGNm10QIM88gsu2g/view",
      sheetLabel: "Lecture",
      telegramUrl: "https://t.me/c/1815963794/2131"
    },
    {
      id: "501-gyn-w3-breech-presentation",
      kind: "lecture",
      lectureId: "501-gyn501-obgyn-midterm-lectures-al-kasr-pm8zyl",
      subjectId: "obgyn",
      title: "Breech presentation",
      note: "Week 3 · Obstetrics & Gynecology · Obs 2025 pp. 100-104 · Obs 2026 pp. 86-90",
      sheetUrl: "https://drive.google.com/file/d/1v19hbjicGUBQnjOP0iq73rXOc5G_V4SV/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-pad-w3-lower-respiratory-tract-infection",
      kind: "lecture",
      lectureId: "501-ped501-illustrated-textbook-of-paediatrics-6th-edition-h2xjax",
      subjectId: "pediatrics",
      title: "Lower respiratory tract infection",
      note: "Week 3 · Pediatrics · pp. 304-307",
      sheetUrl: "https://drive.google.com/file/d/1rL-ZY_7sQc-t8ntg2m40TmEQsnU7zwPM/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-pad-w3-bronchiectasis",
      kind: "lecture",
      lectureId: "501-ped501-illustrated-textbook-of-paediatrics-6th-edition-h2xjax",
      subjectId: "pediatrics",
      title: "Bronchiectasis",
      note: "Week 3 · Pediatrics · p. 316",
      sheetUrl: "https://drive.google.com/file/d/1UmqKCTo32kwPVxmW5LjhyXwqBCBpbgUU/view",
      sheetLabel: "Book"
    },
    {
      id: "501-pad-w3-upper-respiratory-tract-infection",
      kind: "lecture",
      lectureId: "501-ped501-illustrated-textbook-of-paediatrics-6th-edition-h2xjax",
      subjectId: "pediatrics",
      title: "Upper respiratory tract infection",
      note: "Week 3 · Pediatrics · pp. 300-304",
      sheetUrl: "https://drive.google.com/file/d/1rL-ZY_7sQc-t8ntg2m40TmEQsnU7zwPM/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-vasc-w3-acute-limb-ischemia-continued",
      kind: "lecture",
      lectureId: "501-sur501-acute-limb-ischemia-pmqgl6",
      subjectId: "vascular-surgery",
      title: "Acute limb ischemia (continued)",
      note: "Week 3 · Vascular Surgery",
      sheetUrl: "https://drive.google.com/file/d/1lH1yt0feXj0_x2_RmBGU0m62hp06U5bp/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-vasc-w3-chronic-limb-ischemia",
      kind: "lecture",
      lectureId: "501-sur501-chronic-limb-ischemia-xpxeum",
      subjectId: "vascular-surgery",
      title: "Chronic limb ischemia",
      note: "Week 3 · Vascular Surgery · all the PDF",
      sheetUrl: "https://drive.google.com/file/d/1JZzm60q4y6GtNCfFjM3AjGzZ4lqieT6u/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-reh-w3-seronegative-spondyloarthropathies",
      kind: "lecture",
      lectureId: "501-reh-w3-seronegative-spondyloarthropathies",
      subjectId: "rehabilitation",
      title: "Introduction to seronegative spondyloarthropathies",
      note: "Week 3 · Rehabilitation"
    },
    {
      id: "501-rheum-w4-scleroderma-inflammatory-myositis",
      kind: "lecture",
      lectureId: "501-med501-systemic-sclerosis-inflammatory-myopathies-dngbpt",
      subjectId: "rheumatology",
      title: "Scleroderma and inflammatory myositis",
      note: "Week 4 · Rheumatology",
      sheetUrl: "https://drive.google.com/drive/folders/1qjjvc-TiVHmDfo7t9aonCJsFYVCKaZlT",
      sheetLabel: "Folder"
    },
    {
      id: "501-gen-w4-genetic-testing-gene-therapies",
      kind: "lecture",
      lectureId: "501-gen501-genetics-lissauer-chapter-extract-dec-6-vgfm1t",
      subjectId: "genetics",
      title: "Genetic testing and gene-based therapies",
      note: "Week 4 · Genetics · pp. 141-143",
      sheetUrl: "https://drive.google.com/file/d/1gdbf-kQ0B8nOR26_0JQu2n1L6X7zIl6f/view",
      sheetLabel: "Book"
    },
    {
      id: "501-gyn-w4-obstetric-trauma",
      kind: "lecture",
      lectureId: "501-gyn501-obgyn-midterm-lectures-al-kasr-pm8zyl",
      subjectId: "obgyn",
      title: "Obstetric trauma",
      note: "Week 4 · Obstetrics & Gynecology",
      sheetUrl: "https://drive.google.com/file/d/1FEPYpG4UgT5L9yyrjxP1--ckd17oewMC/view",
      sheetLabel: "Book",
      telegramUrl: "https://t.me/c/1815963794/2135"
    },
    {
      id: "501-gyn-w4-third-stage-complications",
      kind: "lecture",
      lectureId: "501-gyn501-obgyn-midterm-lectures-al-kasr-pm8zyl",
      subjectId: "obgyn",
      title: "Complications of the third stage",
      note: "Week 4 · Obstetrics & Gynecology",
      sheetUrl: "https://drive.google.com/file/d/1xJc1DIyLLBkHu2M9IE8zYpNMuCA5_Ffu/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-gyn-w4-malpresentation-rest",
      kind: "lecture",
      lectureId: "501-gyn501-obgyn-midterm-lectures-al-kasr-pm8zyl",
      subjectId: "obgyn",
      title: "Rest of malpresentation (face, brow, shoulder, cord)",
      note: "Week 4 · Obstetrics & Gynecology",
      sheetUrl: "https://drive.google.com/file/d/15o24a-Ga_sA2bixYWWzexMrHHYwpPMG7/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-pad-w4-bronchial-asthma",
      kind: "lecture",
      lectureId: "501-ped501-illustrated-textbook-of-paediatrics-6th-edition-h2xjax",
      subjectId: "pediatrics",
      title: "Bronchial asthma",
      note: "Week 4 · Pediatrics · pp. 307-315",
      sheetUrl: "https://drive.google.com/file/d/1UmqKCTo32kwPVxmW5LjhyXwqBCBpbgUU/view",
      sheetLabel: "Book"
    },
    {
      id: "501-pad-w4-cystic-fibrosis",
      kind: "lecture",
      lectureId: "501-ped501-illustrated-textbook-of-paediatrics-6th-edition-h2xjax",
      subjectId: "pediatrics",
      title: "Cystic fibrosis",
      note: "Week 4 · Pediatrics · pp. 317-320",
      sheetUrl: "https://drive.google.com/file/d/1UmqKCTo32kwPVxmW5LjhyXwqBCBpbgUU/view",
      sheetLabel: "Book"
    },
    {
      id: "501-pad-w4-allergy",
      kind: "lecture",
      lectureId: "501-ped501-illustrated-textbook-of-paediatrics-6th-edition-h2xjax",
      subjectId: "pediatrics",
      title: "Allergy",
      note: "Week 4 · Pediatrics · pp. 292-298",
      sheetUrl: "https://drive.google.com/file/d/1UmqKCTo32kwPVxmW5LjhyXwqBCBpbgUU/view",
      sheetLabel: "Book"
    },
    {
      id: "501-pad-w4-tuberculosis",
      kind: "lecture",
      lectureId: "501-ped501-illustrated-textbook-of-paediatrics-6th-edition-h2xjax",
      subjectId: "pediatrics",
      title: "Tuberculosis",
      note: "Week 4 · Pediatrics · pp. 279-281",
      sheetUrl: "https://drive.google.com/file/d/1UmqKCTo32kwPVxmW5LjhyXwqBCBpbgUU/view",
      sheetLabel: "Book"
    },
    {
      id: "501-orth-w4-upper-limb-fractures-rest",
      kind: "lecture",
      lectureId: "501-ort501-upper-limb-fractures-injuries-xxmx7u",
      subjectId: "orthopedics",
      title: "Rest of upper limb fractures",
      note: "Week 4 · Orthopedics",
      sheetUrl: "https://drive.google.com/file/d/1co1wbKQW_R2kmjMgcPluGn8J4kV9RFWR/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-vasc-w4-popliteal-artery-aneurysm",
      kind: "lecture",
      lectureId: "501-sur501-abdominal-aortic-aneurysm-njkjs0",
      subjectId: "vascular-surgery",
      title: "Popliteal artery aneurysm",
      note: "Week 4 · Vascular Surgery",
      sheetUrl: "https://drive.google.com/file/d/1GzWKACBxSnLA48JC-CEyzY3ZHDBijHV6/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-vasc-w4-splanchnic-artery-aneurysm",
      kind: "lecture",
      lectureId: "501-sur501-abdominal-aortic-aneurysm-njkjs0",
      subjectId: "vascular-surgery",
      title: "Splanchnic artery aneurysm",
      note: "Week 4 · Vascular Surgery",
      sheetUrl: "https://drive.google.com/file/d/1GzWKACBxSnLA48JC-CEyzY3ZHDBijHV6/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-vasc-w4-abdominal-aortic-aneurysm",
      kind: "lecture",
      lectureId: "501-sur501-abdominal-aortic-aneurysm-njkjs0",
      subjectId: "vascular-surgery",
      title: "Abdominal aortic aneurysm",
      note: "Week 4 · Vascular Surgery",
      sheetUrl: "https://drive.google.com/file/d/1GzWKACBxSnLA48JC-CEyzY3ZHDBijHV6/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-vasc-w4-diabetic-foot",
      kind: "lecture",
      lectureId: "501-vasc-w4-diabetic-foot",
      subjectId: "vascular-surgery",
      title: "Management of diabetic foot",
      note: "Week 4 · Vascular Surgery",
      sheetUrl: "https://drive.google.com/file/d/1wLD8xXzEFDGPjXWQz_nlrLaRoVG4QDB5/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-vasc-w4-amputation",
      kind: "lecture",
      lectureId: "501-sur501-basic-vascular-surgical-techniques-amputations-uldrua",
      subjectId: "vascular-surgery",
      title: "Amputation",
      note: "Week 4 · Vascular Surgery",
      sheetUrl: "https://drive.google.com/file/d/1Nm0S_XT-PH7x-frzKjLk8QHTtHYG3BsK/view",
      sheetLabel: "Lecture"
    },
    {
      id: "501-reh-w4-sle-rehabilitation",
      kind: "lecture",
      lectureId: "501-reh501-rehabilitation-in-sle-45tzmb",
      subjectId: "rehabilitation",
      title: "SLE (rehabilitation)",
      note: "Week 4 · Rehabilitation",
      telegramUrl: "https://t.me/c/1815963794/2139"
    },
  ],
  items: []
};
