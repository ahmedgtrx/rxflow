// What the News page and each module's coverage tracker show for Semester 401:
// the topics the class has covered so far, week by week, taken from the class's
// weekly reports (Weeks 1-4, December 2026).
//
// A topic carries the subject it was taught under and, where a matching lecture
// exists in the 401 library, that lecture's id, so the module page files the
// topic under the right section and the student can jump straight to it. A topic
// with no matching lecture carries its own id as `lectureId`, the same convention
// the 402 bulletin uses for an unlinked topic.
//
// `branch` is the division the class folder puts the topic under, so Medicine
// 401 files a topic under Cardiology or Chest instead of a generic section.
// `kind: "clinical"` is the OSCE taken that week. Page numbers are the ones the
// weekly reports gave, kept in the note so a student can find the reading. This
// is plain data: the admin screen writes the same shape into the news_topics
// table.

window.newsDataBySemester ??= {};
window.newsDataBySemester["401"] = {
  semester: "401",
  subjects: [
    { id: "med401", title: "Medicine 401" },
    { id: "sur401", title: "Surgery 401" },
    { id: "obg401", title: "Gynecology & Obstetrics 401" },
    { id: "pead401", title: "Pediatrics 401" },
  ],
  topics: [
    {
      id: "401-cardio-w1-symptomatology-of-heart-disease",
      kind: "lecture",
      lectureId: "401-cardio-w1-symptomatology-of-heart-disease",
      subjectId: "med401",
      branch: "cardiology",
      title: "Symptomatology of heart disease",
      note: "Week 1 · Cardiology · the lecture was an introduction with no reading source"
    },
    {
      id: "401-cardio-w2-ischemic-heart-diseases",
      kind: "lecture",
      lectureId: "401-cardio-w2-ischemic-heart-diseases",
      subjectId: "med401",
      branch: "cardiology",
      title: "Ischemic heart diseases",
      note: "Week 2 · Cardiology · the lecture stopped at slide 47"
    },
    {
      id: "401-cardio-w3-acute-coronary-syndrome",
      kind: "lecture",
      lectureId: "401-cardio-w3-acute-coronary-syndrome",
      subjectId: "med401",
      branch: "cardiology",
      title: "Acute coronary syndrome (unstable angina, STEMI, NSTEMI)",
      note: "Week 3 · Cardiology"
    },
    {
      id: "401-cardio-w4-pulmonary-embolism",
      kind: "lecture",
      lectureId: "401-cardio-w4-pulmonary-embolism",
      subjectId: "med401",
      branch: "cardiology",
      title: "Pulmonary embolism",
      note: "Week 4 · Cardiology"
    },
    {
      id: "401-chest-w1-symptomatology-and-cough",
      kind: "lecture",
      lectureId: "401-med401-2-source-010",
      subjectId: "med401",
      branch: "chest",
      title: "Symptomatology and cough",
      note: "Week 1 · Chest"
    },
    {
      id: "401-chest-w2-pulmonary-function-tests",
      kind: "lecture",
      lectureId: "401-med401-2-source-011",
      subjectId: "med401",
      branch: "chest",
      title: "Pulmonary function tests",
      note: "Week 2 · Chest"
    },
    {
      id: "401-chest-w3-bronchial-asthma-and-airway-disease",
      kind: "lecture",
      lectureId: "401-med401-2-source-009",
      subjectId: "med401",
      branch: "chest",
      title: "Bronchial asthma, subglottic stenosis and vocal cord dysfunction syndrome",
      note: "Week 3 · Chest · the lecture stopped at slide 29"
    },
    {
      id: "401-chest-w4-bronchial-asthma-part-2",
      kind: "lecture",
      lectureId: "401-med401-2-source-009",
      subjectId: "med401",
      branch: "chest",
      title: "Bronchial asthma, part 2",
      note: "Week 4 · Chest"
    },
    {
      id: "401-chest-w4-copd",
      kind: "lecture",
      lectureId: "401-med401-2-source-007",
      subjectId: "med401",
      branch: "chest",
      title: "COPD",
      note: "Week 4 · Chest"
    },
    {
      id: "401-sur-w2-burns",
      kind: "lecture",
      lectureId: "401-sur-w2-burns",
      subjectId: "sur401",
      title: "Burns",
      note: "Week 2 · Surgery"
    },
    {
      id: "401-sur-w3-shock",
      kind: "lecture",
      lectureId: "401-sur-w3-shock",
      subjectId: "sur401",
      title: "Shock",
      note: "Week 3 · Surgery"
    },
    {
      id: "401-sur-w4-metabolic-response-to-trauma",
      kind: "lecture",
      lectureId: "401-sur-w4-metabolic-response-to-trauma",
      subjectId: "sur401",
      title: "Metabolic response to trauma and injuries",
      note: "Week 4 · Surgery"
    },
    {
      id: "401-obg-w1-anatomy-of-pelvic-floor-and-fgt",
      kind: "lecture",
      lectureId: "401-obg-w1-anatomy-of-pelvic-floor-and-fgt",
      subjectId: "obg401",
      title: "Anatomy of the pelvic floor and female genital tract",
      note: "Week 1 · Obstetrics & Gynecology · Kasr Al-Ainy book pp. 1-12",
      sheetUrl: "https://drive.google.com/file/d/1dNTkLA1Dvg-ACaztimZk-UkTJrg5mgg2/view",
      sheetLabel: "Book"
    },
    {
      id: "401-obg-w1-bleeding-in-early-pregnancy",
      kind: "lecture",
      lectureId: "401-obg-w1-bleeding-in-early-pregnancy",
      subjectId: "obg401",
      title: "Bleeding in early pregnancy and abortion",
      note: "Week 1 · Obstetrics & Gynecology · Kasr Al-Ainy book pp. 21-28",
      sheetUrl: "https://drive.google.com/file/d/1VAYMBX-jxGG-dRkR0dWSBNzuo7plDfz-/view",
      sheetLabel: "Book"
    },
    {
      id: "401-obg-w2-ectopic-pregnancy",
      kind: "lecture",
      lectureId: "401-obg-w2-ectopic-pregnancy",
      subjectId: "obg401",
      title: "Ectopic pregnancy",
      note: "Week 2 · Obstetrics & Gynecology · Kasr Al-Ainy book pp. 28-33",
      sheetUrl: "https://drive.google.com/file/d/1SQTqIPVhfztS_j5VCmHlEGvXkwAt-DGN/view",
      sheetLabel: "Book"
    },
    {
      id: "401-obg-w2-gestational-trophoblastic-disease",
      kind: "lecture",
      lectureId: "401-obg-w2-gestational-trophoblastic-disease",
      subjectId: "obg401",
      title: "Gestational trophoblastic diseases",
      note: "Week 2 · Obstetrics & Gynecology · Kasr Al-Ainy book pp. 33-40",
      sheetUrl: "https://drive.google.com/file/d/1HqJwEXt2hVWvLN5pvVHDUL-eXE5iXklE/view",
      sheetLabel: "Book"
    },
    {
      id: "401-obg-w3-antepartum-haemorrhage",
      kind: "lecture",
      lectureId: "401-obg-w3-antepartum-haemorrhage",
      subjectId: "obg401",
      title: "Antepartum haemorrhage (APH)",
      note: "Week 3 · Obstetrics & Gynecology · Kasr Al-Ainy book pp. 40-49",
      sheetUrl: "https://drive.google.com/file/d/1JmVDhKV3jfzKpJF-n_0pjyX1JVZP3O2S/view",
      sheetLabel: "Book"
    },
    {
      id: "401-obg-w3-amenorrhoea",
      kind: "lecture",
      lectureId: "401-obg-w3-amenorrhoea",
      subjectId: "obg401",
      title: "Amenorrhoea",
      note: "Week 3 · Obstetrics & Gynecology · Kasr Al-Ainy book pp. 27-34",
      sheetUrl: "https://drive.google.com/file/d/10v_nGZg7G3WYB-iOEoXvnWBJdu4geCJk/view",
      sheetLabel: "Book"
    },
    {
      id: "401-obg-w4-embryology-and-menstrual-cycle",
      kind: "lecture",
      lectureId: "401-obg-w4-embryology-and-menstrual-cycle",
      subjectId: "obg401",
      title: "Embryology of the female genital tract and the menstrual cycle",
      note: "Week 4 · Obstetrics & Gynecology · Kasr Al-Ainy gynaecology part pp. 9-18",
      sheetUrl: "https://drive.google.com/file/d/1mN31ygwPE0mphEApXw21V2e_i-NbbZcy/view",
      sheetLabel: "Book"
    },
    {
      id: "401-obg-w4-dysmenorrhoea",
      kind: "lecture",
      lectureId: "401-obg-w4-dysmenorrhoea",
      subjectId: "obg401",
      title: "Dysmenorrhoea",
      note: "Week 4 · Obstetrics & Gynecology · Kasr Al-Ainy gynaecology part pp. 18-19",
      sheetUrl: "https://drive.google.com/file/d/1A8TO7qKCLvOT_14StYo3JZ0ykRTeb_ka/view",
      sheetLabel: "Book"
    },
    {
      id: "401-obg-w4-abnormal-uterine-bleeding",
      kind: "lecture",
      lectureId: "401-obg-w4-abnormal-uterine-bleeding",
      subjectId: "obg401",
      title: "Abnormal uterine bleeding",
      note: "Week 4 · Obstetrics & Gynecology · Kasr Al-Ainy gynaecology part pp. 111-116",
      sheetUrl: "https://drive.google.com/file/d/1A8TO7qKCLvOT_14StYo3JZ0ykRTeb_ka/view",
      sheetLabel: "Book"
    },
    {
      id: "401-ped-w1-child-development-hearing-and-vision",
      kind: "lecture",
      lectureId: "401-ped-w1-child-development-hearing-and-vision",
      subjectId: "pead401",
      title: "Normal child development, hearing and vision",
      note: "Week 1 · Pediatrics · Lissauer pp. 37-46",
      sheetUrl: "https://drive.google.com/file/d/1kJZ8snCwyzFJax2pyPpLwdRK_fXquhTN/view",
      sheetLabel: "Book"
    },
    {
      id: "401-ped-w1-growth-and-development",
      kind: "lecture",
      lectureId: "401-ped-w1-growth-and-development",
      subjectId: "pead401",
      title: "Growth and development",
      note: "Week 1 · Pediatrics · Lissauer pp. 198-202",
      sheetUrl: "https://drive.google.com/file/d/136SqaUc3ZCR41upwPsgf8FCpWkIB0kR9/view",
      sheetLabel: "Book"
    },
    {
      id: "401-ped-w2-growth-abnormalities",
      kind: "lecture",
      lectureId: "401-ped-w2-growth-abnormalities",
      subjectId: "pead401",
      title: "Growth abnormalities",
      note: "Week 2 · Pediatrics · Lissauer pp. 198-209",
      sheetUrl: "https://drive.google.com/file/d/136SqaUc3ZCR41upwPsgf8FCpWkIB0kR9/view",
      sheetLabel: "Book"
    },
    {
      id: "401-ped-w2-puberty",
      kind: "lecture",
      lectureId: "401-ped-w2-puberty",
      subjectId: "pead401",
      title: "Puberty",
      note: "Week 2 · Pediatrics · Lissauer pp. 209-213",
      sheetUrl: "https://drive.google.com/file/d/1dMqiyzbp6KIIYFdm8z_UOmKRKLmCf8WE/view",
      sheetLabel: "Book"
    },
    {
      id: "401-ped-w3-nutrition-and-feeding",
      kind: "lecture",
      lectureId: "401-ped-w3-nutrition-and-feeding",
      subjectId: "pead401",
      title: "Nutrition and feeding",
      note: "Week 3 · Pediatrics · Lissauer pp. 216-220",
      sheetUrl: "https://drive.google.com/file/d/1z4W9khMufXDj9FSxcW3nv02UnT4xmI8-/view",
      sheetLabel: "Book"
    },
    {
      id: "401-ped-w3-rickets",
      kind: "lecture",
      lectureId: "401-ped-w3-rickets",
      subjectId: "pead401",
      title: "Rickets",
      note: "Week 3 · Pediatrics · Lissauer pp. 226-227",
      sheetUrl: "https://drive.google.com/file/d/1RE5vYkWSDiz_ewafTogW6ZNcauEpNLEw/view",
      sheetLabel: "Book"
    },
    {
      id: "401-ped-w4-congenital-heart-disease-and-heart-failure",
      kind: "lecture",
      lectureId: "401-ped-w4-congenital-heart-disease-and-heart-failure",
      subjectId: "pead401",
      title: "Congenital heart disease and heart failure",
      note: "Week 4 · Pediatrics · Lissauer pp. 323-326",
      sheetUrl: "https://drive.google.com/file/d/1jpkpeIJ3anlVMI8qtolhcOJpp9gTMJ94/view",
      sheetLabel: "Book"
    },
    {
      id: "401-ped-w4-left-to-right-shunts",
      kind: "lecture",
      lectureId: "401-ped-w4-left-to-right-shunts",
      subjectId: "pead401",
      title: "Left-to-right shunts (VSD, ASD, PDA)",
      note: "Week 4 · Pediatrics · Lissauer pp. 328-332",
      sheetUrl: "https://drive.google.com/file/d/1pINShykGB7Ozfh4mwRBERJrzt-Gda38-/view",
      sheetLabel: "Book"
    },
    {
      id: "401-cardio-osce-w2-history-taking",
      kind: "clinical",
      lectureId: "401-cardio-osce-w2-history-taking",
      subjectId: "med401",
      branch: "cardiology",
      title: "History taking",
      note: "Week 2 · Cardiology OSCE"
    },
    {
      id: "401-cardio-osce-w2-symptomatology",
      kind: "clinical",
      lectureId: "401-cardio-osce-w2-symptomatology",
      subjectId: "med401",
      branch: "cardiology",
      title: "Symptomatology of cardiac diseases",
      note: "Week 2 · Cardiology OSCE"
    },
    {
      id: "401-chest-osce-w2-history-taking",
      kind: "clinical",
      lectureId: "401-chest-osce-w2-history-taking",
      subjectId: "med401",
      branch: "chest",
      title: "History taking",
      note: "Week 2 · Chest OSCE"
    },
    {
      id: "401-chest-osce-w2-symptomatology",
      kind: "clinical",
      lectureId: "401-chest-osce-w2-symptomatology",
      subjectId: "med401",
      branch: "chest",
      title: "Symptomatology of chest diseases",
      note: "Week 2 · Chest OSCE"
    },
    {
      id: "401-sur-osce-w2-history-taking",
      kind: "clinical",
      lectureId: "401-sur-osce-w2-history-taking",
      subjectId: "sur401",
      title: "History taking of surgery",
      note: "Week 2 · Surgery OSCE"
    },
    {
      id: "401-obg-osce-w2-history-taking",
      kind: "clinical",
      lectureId: "401-obg-osce-w2-history-taking",
      subjectId: "obg401",
      title: "History taking in obstetrics",
      note: "Week 2 · OBG OSCE"
    },
    {
      id: "401-ped-osce-w2-history-taking",
      kind: "clinical",
      lectureId: "401-ped-osce-w2-history-taking",
      subjectId: "pead401",
      title: "Pediatric history taking",
      note: "Week 2 · Pediatrics OSCE"
    },
    {
      id: "401-cardio-osce-w3-pulse",
      kind: "clinical",
      lectureId: "401-cardio-osce-w3-pulse",
      subjectId: "med401",
      branch: "cardiology",
      title: "Pulse",
      note: "Week 3 · Cardiology OSCE"
    },
    {
      id: "401-chest-osce-w3-pulse",
      kind: "clinical",
      lectureId: "401-chest-osce-w3-pulse",
      subjectId: "med401",
      branch: "chest",
      title: "Pulse",
      note: "Week 3 · Chest OSCE"
    },
    {
      id: "401-sur-osce-w3-swellings",
      kind: "clinical",
      lectureId: "401-sur-osce-w3-swellings",
      subjectId: "sur401",
      title: "Swellings",
      note: "Week 3 · Surgery OSCE"
    },
    {
      id: "401-obg-osce-w3-fertilization-and-implantation",
      kind: "clinical",
      lectureId: "401-obg-osce-w3-fertilization-and-implantation",
      subjectId: "obg401",
      title: "Fertilization and implantation",
      note: "Week 3 · OBG OSCE"
    },
    {
      id: "401-ped-osce-w3-rickets",
      kind: "clinical",
      lectureId: "401-ped-osce-w3-rickets",
      subjectId: "pead401",
      title: "Rickets",
      note: "Week 3 · Pediatrics OSCE"
    },
    {
      id: "401-cardio-osce-w4-general-examination-and-pulse",
      kind: "clinical",
      lectureId: "401-cardio-osce-w4-general-examination-and-pulse",
      subjectId: "med401",
      branch: "cardiology",
      title: "General examination, pulse, peripheral pulsations and blood pressure",
      note: "Week 4 · Cardiology OSCE"
    },
    {
      id: "401-cardio-osce-w4-angina-and-heart-failure-case",
      kind: "clinical",
      lectureId: "401-cardio-osce-w4-angina-and-heart-failure-case",
      subjectId: "med401",
      branch: "cardiology",
      title: "Angina and heart failure case",
      note: "Week 4 · Cardiology OSCE"
    },
    {
      id: "401-chest-osce-w4-anthropometry",
      kind: "clinical",
      lectureId: "401-chest-osce-w4-anthropometry",
      subjectId: "med401",
      branch: "chest",
      title: "Waist, hip and height measurements, head-to-pubis ratio",
      note: "Week 4 · Chest OSCE"
    },
    {
      id: "401-chest-osce-w4-surface-anatomy-of-the-lung",
      kind: "clinical",
      lectureId: "401-chest-osce-w4-surface-anatomy-of-the-lung",
      subjectId: "med401",
      branch: "chest",
      title: "Surface anatomy of the lung and lobes",
      note: "Week 4 · Chest OSCE"
    },
    {
      id: "401-chest-osce-w4-copd-and-asthma-case",
      kind: "clinical",
      lectureId: "401-chest-osce-w4-copd-and-asthma-case",
      subjectId: "med401",
      branch: "chest",
      title: "COPD and bronchial asthma case",
      note: "Week 4 · Chest OSCE"
    },
    {
      id: "401-sur-osce-w4-neck-swelling-case",
      kind: "clinical",
      lectureId: "401-sur-osce-w4-neck-swelling-case",
      subjectId: "sur401",
      title: "Swelling at the back of the neck case",
      note: "Week 4 · Surgery OSCE"
    },
    {
      id: "401-obg-osce-w4-diagnosis-of-pregnancy",
      kind: "clinical",
      lectureId: "401-obg-osce-w4-diagnosis-of-pregnancy",
      subjectId: "obg401",
      title: "Diagnosis of pregnancy",
      note: "Week 4 · OBG OSCE · Kasr Al-Ainy obstetrics part pp. 10-15"
    },
    {
      id: "401-ped-osce-w4-local-cardiac-examination",
      kind: "clinical",
      lectureId: "401-ped-osce-w4-local-cardiac-examination",
      subjectId: "pead401",
      title: "Local cardiac examination",
      note: "Week 4 · Pediatrics OSCE"
    },
    {
      id: "401-ped-osce-w4-vsd-case",
      kind: "clinical",
      lectureId: "401-ped-osce-w4-vsd-case",
      subjectId: "pead401",
      title: "VSD case",
      note: "Week 4 · Pediatrics OSCE"
    },
  ],
  items: []
};
