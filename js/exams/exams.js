import { mountTabs, enterView } from "../shared/view-tabs.js";

const examsHeading = document.getElementById("exams-heading");
const examsStatus = document.getElementById("exams-status");
const examDays = document.getElementById("exam-days");
const examHalls = document.getElementById("exam-halls");
const examsFootnote = document.querySelector(".exams-footnote");
function renderExams(activeExamType, direction) {
  const count = renderExamList(examDays, getSelectedSemester(), activeExamType);
  examsStatus.textContent = count ? "" : activeExamType === "midterm"
    ? "No midterm exams listed yet." : "No finals listed yet.";
  // The footnote explains an empty list, so it goes away once dates are shown.
  if (examsFootnote) examsFootnote.hidden = count > 0;
  renderExamHalls(examHalls, getSelectedSemester());
  enterView(count ? examDays : examsStatus, direction);
}

whenSignedIn(async () => {
  examsHeading.textContent = "Semester " + getSelectedSemester() + " exams";
  try {
    await loadExamData();
    mountTabs(document.querySelector("[aria-label='Exam type']"), [
      { value: "midterm", label: "Midterm", attributes: { "data-exam-type": "midterm" } },
      { value: "finals", label: "Finals", attributes: { "data-exam-type": "finals" } }
    ], "midterm", renderExams);
    renderExams("midterm", 0);
  } catch {
    examsStatus.textContent = "The exam schedule could not be loaded. Try refreshing the page.";
  }
});
