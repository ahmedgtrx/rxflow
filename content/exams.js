// Dated exams are now stored in Supabase (public.exam_schedule) and managed by
// semester admins inside RxFlow. The array below is kept only as the initial
// seed snapshot for reference. Exam halls remain maintained here.
window.examScheduleData = [
  // Semester 401 midterms, from the faculty midterm sheet the class was sent on
  // 18 Dec 2026. The sheet gives dates only, so no times or halls are set here.
  { semester: "401", type: "midterm", subjectId: "med401", subject: "Medicine 401", date: "2027-01-16" },
  { semester: "401", type: "midterm", subjectId: "pead401", subject: "Pediatrics 401", date: "2027-01-20" },
  { semester: "401", type: "midterm", subjectId: "sur401", subject: "Surgery 401", date: "2027-01-23" },
  { semester: "401", type: "midterm", subjectId: "obg401", subject: "Gynecology & Obstetrics 401", date: "2027-01-27" },

  // Semester 402, Fall 2026–2027. The sheet lists Pediatrics as PAD 402.
  { semester: "402", type: "midterm", subjectId: "sur402-1", subject: "Surgery 402-1", date: "2027-01-13" },
  { semester: "402", type: "midterm", subjectId: "med402-1", subject: "Medicine 402-1", date: "2027-01-16" },
  { semester: "402", type: "midterm", subjectId: "ped402", subject: "Pediatrics 402", date: "2027-01-20" },
  { semester: "402", type: "midterm", subjectId: "med402-2", subject: "Medicine 402-2", date: "2027-01-23" },
  { semester: "402", type: "midterm", subjectId: "gyna402", subject: "Gynecology & Obstetrics 402", date: "2027-01-27" }
];

// Exam halls are kept apart from the dated papers above: the faculty sheet for
// 301 names a room per subject but no dates yet, so there is nothing to attach
// them to. One row per subject, in the order the sheet lists them.
window.examHalls = {
  "301": [
    { subject: "Anatomy", hall: "1 MC" },
    { subject: "Physiology", hall: "129 MC" },
    { subject: "Parasitology", hall: "206 MC" },
    { subject: "Microbiology", hall: "235 MC" },
    { subject: "Biochemistry", hall: "287 MC" },
    { subject: "Histology", hall: "240 MC" },
    { subject: "Pharmacology", hall: "416 MC" },
    { subject: "PCD", hall: "508 MC" },
    { subject: "Pathology", hall: "601 SE" }
  ]
};
