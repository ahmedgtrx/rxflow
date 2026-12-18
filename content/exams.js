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
  { semester: "401", type: "midterm", subject: "Gynecology & Obstetrics 401", date: "2027-01-27" }
];
