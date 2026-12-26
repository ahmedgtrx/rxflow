import { mountTabs, enterView } from "../shared/view-tabs.js";
import { examCourses, deleteExam, loadExamHalls, loadExams, saveExam, types } from "./exam-data.js";
import { renderExamList, renderExamHalls } from "./exam-list.js";

export async function mountExamSchedule(host, semester, isActive = () => true) {
  const [catalog] = await Promise.all([
    loadCatalog(semester),
    loadExamHalls().catch(() => {})
  ]);
  if (!isActive()) return;
  const { choices, names } = examCourses(catalog);
  let entries = await loadExams(semester, names);
  if (!isActive()) return;

  host.innerHTML = `
    <div class="exam-toolbar">
      <div class="segmented-control" role="group" aria-label="Exam type"></div>
    </div>
    <div class="exam-days" aria-live="polite"></div>
    <div class="exam-halls" hidden></div>`;
  const toolbar = host.querySelector(".exam-toolbar");
  const days = host.querySelector(".exam-days");
  let actions;
  let activeType = Object.keys(types).find(type => entries.some(e => e.type === type)) ?? "midterm";

  function render(type, direction) {
    activeType = type;
    if (!renderExamList(days, entries, type, actions)) {
      const empty = document.createElement("p");
      empty.className = "exam-empty";
      empty.textContent = "No " + types[type].toLowerCase() + " exams listed yet.";
      days.append(empty);
    }
    enterView(days, direction);
  }
  const tabs = mountTabs(toolbar.firstElementChild, Object.entries(types).map(([value, label]) =>
    ({ value, label, attributes: { "data-exam-type": value } })), activeType, render);
  render(activeType, 0);
  renderExamHalls(host.querySelector(".exam-halls"), semester);

  if (!await rxIsSemesterAdmin(semester) || !isActive()) return;

  async function change(previous, next) {
    try {
      if (next) {
        const saved = await saveExam(previous, next, names);
        entries = previous ? entries.map(e => e.id === previous.id ? saved : e) : [...entries, saved];
        tabs.select(saved.type);
      } else {
        await deleteExam(previous);
        entries = entries.filter(e => e.id !== previous.id);
        render(activeType, 0);
      }
    } catch (failure) {
      if (failure.stale) {
        entries = await loadExams(semester, names).catch(() => entries);
        render(activeType, 0);
      }
      throw failure;
    }
  }

  try {
    const { createExamEditor } = await import("./exam-editor.js");
    if (!isActive()) return;
    actions = createExamEditor(toolbar, semester, choices, types, () => activeType, change);
    render(activeType, 0);
  } catch {
    toolbar.append("Could not load the exam editor. Refresh to retry.");
  }
}

const heading = document.getElementById("exams-heading");
if (heading) whenSignedIn(async () => {
  const semester = getSelectedSemester();
  heading.textContent = "Semester " + semester + " exams";
  const status = document.getElementById("exams-status");
  try {
    await mountExamSchedule(document.getElementById("exam-view"), semester);
    status.textContent = "";
  } catch {
    status.textContent = "The exam schedule could not be loaded. Try refreshing the page.";
  }
});
