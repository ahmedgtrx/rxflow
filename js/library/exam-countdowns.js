import { loadExams, types } from "../exams/exam-data.js";

export function createExamCountdowns(semester) {
  const rows = [];
  const count = document.getElementById("upcoming-count");
  const dateLabel = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  let exams = [];
  let rawExams = [];
  let timer;
  let loaded = false;

  function paint({ badge, subjects }) {
    const exam = exams.find(entry => subjects.has(entry.subjectId));
    badge.hidden = !exam;
    if (!exam) return;
    const days = exam.days === 0 ? "Today" : exam.days === 1 ? "1 day" : exam.days + " days";
    const subjectName = subjects.get(exam.subjectId) ?? exam.subjectId;
    badge.dateTime = exam.date;
    badge.querySelector("span").textContent = types[exam.type] + " · " + dateLabel.format(Date.parse(exam.date));
    badge.querySelector("b").textContent = days;
    badge.dataset.urgency = exam.days <= 3 ? "urgent" : exam.days <= 7 ? "soon" : exam.days <= 14 ? "near" : "later";
    badge.title = subjectName + " · " + exam.date;
    badge.setAttribute("aria-label", badge.title + ", " + types[exam.type] + ", " + days);
  }

  function apply() {
    const now = new Date();
    // Compare calendar days, even when daylight saving changes the day's length.
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    exams = rawExams.map(exam => ({
      ...exam, days: (Date.parse(exam.date) - today) / 86400000
    })).filter(exam => exam.days >= 0).sort((a, b) => a.days - b.days);
    count.textContent = exams.length ? exams.length + " upcoming exam" + (exams.length === 1 ? "" : "s") : "";
    rows.forEach(paint);
    clearTimeout(timer);
    timer = setTimeout(apply, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now);
  }

  function refresh() {
    return loadExams(semester).then(data => {
      rawExams = data;
      loaded = true;
      apply();
    }).catch(() => { /* The Library remains usable if exam dates are unavailable. */ });
  }

  refresh();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && loaded) refresh();
  });

  return (heading, subjects) => {
    const badge = document.createElement("time");
    badge.className = "exam-countdown";
    badge.innerHTML = `<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
      <rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10H21M8 3V7M16 3V7"/></svg><span></span><b></b>`;
    heading.append(badge);
    const row = { badge, subjects: new Map(subjects.map(subject => [subject.id, subject.title])) };
    rows.push(row);
    paint(row);
  };
}
