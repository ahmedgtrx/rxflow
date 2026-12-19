let examDataRequest;

function loadExamData() {
  if (Array.isArray(window.examScheduleData)) return Promise.resolve();
  examDataRequest ??= loadScript("content/exams.js").catch(error => {
    examDataRequest = undefined;
    throw error;
  });
  return examDataRequest;
}

function parseExamDate(value) {
  const match = String(value ?? "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (date.getFullYear() !== Number(match[1]) || date.getMonth() !== Number(match[2]) - 1 || date.getDate() !== Number(match[3])) return null;
  return date;
}

function formatExamTime(value) {
  const match = String(value ?? "").match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return "";
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return "";
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
}

// The date column reads like the faculty sheet the class gets: "Sat 16-1-27",
// day first, then d-m-yy with no leading zeros.
function formatExamDayShort(date) {
  const day = parseExamDate(date);
  const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(day);
  return `${weekday} ${day.getDate()}-${day.getMonth() + 1}-${String(day.getFullYear()).slice(-2)}`;
}

function formatExamDayLong(date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long", month: "long", day: "numeric", year: "numeric"
  }).format(parseExamDate(date));
}

// One chip per paper, so a day with two papers carries both in the same row.
function createExamChip(exam) {
  const chip = document.createElement("span");
  const subject = document.createElement("span");
  const tag = document.createElement("span");
  chip.className = "exam-chip";
  subject.className = "exam-chip-subject";
  subject.textContent = exam.subject;
  chip.append(subject);
  const start = formatExamTime(exam.start);
  const end = formatExamTime(exam.end);
  const details = [start && end ? `${start}–${end}` : start || end, exam.hall].filter(Boolean);
  if (details.length) {
    const detail = document.createElement("span");
    detail.className = "exam-chip-detail";
    detail.textContent = details.join(" · ");
    chip.append(detail);
  }
  tag.className = "exam-chip-tag";
  tag.textContent = exam.type === "finals" ? "Final" : "Midterm";
  chip.append(tag);
  return chip;
}

// A real table: one row per exam day, the day in the first column and that
// day's papers as chips beside it. Same shape as the paper schedule, and it
// stays two columns on a phone so nothing scrolls sideways.
function createExamTable(rows) {
  const table = document.createElement("table");
  const head = document.createElement("thead");
  const headRow = document.createElement("tr");
  const dayHead = document.createElement("th");
  const papersHead = document.createElement("th");
  const body = document.createElement("tbody");
  table.className = "exam-table";
  dayHead.scope = "col";
  dayHead.className = "exam-table-day";
  dayHead.textContent = "Day";
  papersHead.scope = "col";
  papersHead.textContent = "Papers";
  headRow.append(dayHead, papersHead);
  head.append(headRow);
  for (const [date, exams] of rows) {
    const row = document.createElement("tr");
    const day = document.createElement("th");
    const time = document.createElement("time");
    const papers = document.createElement("td");
    const chips = document.createElement("div");
    day.scope = "row";
    day.className = "exam-table-day";
    time.dateTime = date;
    time.textContent = formatExamDayShort(date);
    time.setAttribute("aria-label", formatExamDayLong(date));
    day.append(time);
    chips.className = "exam-chips";
    for (const exam of exams) chips.append(createExamChip(exam));
    papers.className = "exam-table-papers";
    papers.append(chips);
    row.append(day, papers);
    body.append(row);
  }
  table.append(head, body);
  return table;
}

function renderExamList(container, semester, type) {
  const entries = Array.isArray(window.examScheduleData) ? window.examScheduleData : [];
  const visible = entries.filter(exam =>
    exam.semester === semester && exam.subject && parseExamDate(exam.date) &&
    ["midterm", "finals"].includes(exam.type) && (!type || exam.type === type))
    .sort((a, b) => a.date.localeCompare(b.date) ||
      String(a.start ?? "").padStart(5, "0").localeCompare(String(b.start ?? "").padStart(5, "0")));
  container.replaceChildren();
  const rows = new Map();
  for (const exam of visible) {
    if (!rows.has(exam.date)) rows.set(exam.date, []);
    rows.get(exam.date).push(exam);
  }
  if (rows.size) container.append(createExamTable(rows));
  return visible.length;
}

// Halls belong to a semester, not to a dated paper: the sheet can name the room
// before the date is announced. Rendered as its own small table under the exam
// list, and hidden whenever the semester has no halls on file.
function renderExamHalls(container, semester) {
  if (!container) return 0;
  const rooms = window.examHalls?.[semester];
  const rows = Array.isArray(rooms)
    ? rooms.filter(room => room?.subject && room?.hall)
    : [];
  container.replaceChildren();
  if (!rows.length) {
    container.hidden = true;
    return 0;
  }
  const title = document.createElement("h3");
  title.className = "exam-halls-title";
  title.textContent = "Exam halls";
  const table = document.createElement("table");
  table.className = "exam-table exam-halls-table";
  const head = document.createElement("thead");
  const headRow = document.createElement("tr");
  const subjectHead = document.createElement("th");
  const hallHead = document.createElement("th");
  subjectHead.scope = "col";
  subjectHead.textContent = "Subject";
  hallHead.scope = "col";
  hallHead.textContent = "Hall";
  headRow.append(subjectHead, hallHead);
  head.append(headRow);
  const body = document.createElement("tbody");
  for (const room of rows) {
    const row = document.createElement("tr");
    const subject = document.createElement("th");
    subject.scope = "row";
    subject.className = "exam-hall-subject";
    subject.textContent = room.subject;
    const hall = document.createElement("td");
    hall.className = "exam-hall-room";
    hall.textContent = room.hall;
    row.append(subject, hall);
    body.append(row);
  }
  table.append(head, body);
  container.append(title, table);
  container.hidden = false;
  return rows.length;
}
