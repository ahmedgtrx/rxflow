// Exam dates are maintained here, separately from the weekly class timetable.
// Add one object per exam when the faculty schedule is available. Leave the
// array empty until dates are confirmed; do not estimate missing dates.
// Required fields: semester, type ("midterm" or "finals"), subject, date (YYYY-MM-DD).
// Optional fields: start (24-hour HH:MM), end (24-hour HH:MM), hall.
window.examScheduleData = [
  // Semester 401 midterms, from the faculty midterm sheet the class was sent on
  // 18 Dec 2026. The sheet gives dates only, so no times or halls are set here.
  { semester: "401", type: "midterm", subject: "Medicine 401", date: "2027-01-16" },
  { semester: "401", type: "midterm", subject: "Pediatrics 401", date: "2027-01-20" },
  { semester: "401", type: "midterm", subject: "Surgery 401", date: "2027-01-23" },
  { semester: "401", type: "midterm", subject: "Gynecology & Obstetrics 401", date: "2027-01-27" },

  // Semester 402, Fall 2026–2027. The sheet lists Pediatrics as PAD 402.
  { semester: "402", type: "midterm", subject: "Surgery 402-1", date: "2027-01-13" },
  { semester: "402", type: "midterm", subject: "Medicine 402-1", date: "2027-01-16" },
  { semester: "402", type: "midterm", subject: "Pediatrics 402", date: "2027-01-20" },
  { semester: "402", type: "midterm", subject: "Medicine 402-2", date: "2027-01-23" },
  { semester: "402", type: "midterm", subject: "Gynecology & Obstetrics 402", date: "2027-01-27" }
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
