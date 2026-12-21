import { ViewTabs, enterView } from "../shared/view-tabs.js";
import { createElement as h, createRoot, useLayoutEffect, useRef, useState } from "../vendor/schedule-react.js";

const weekCalendar = document.getElementById("week-calendar");
const calendarDays = document.getElementById("calendar-days");
const calendarBody = document.getElementById("calendar-body");
const scheduleControls = document.getElementById("schedule-controls");
const scheduleHeading = document.getElementById("schedule-heading");
const scheduleStatus = document.getElementById("schedule-status");
const eventDetails = document.getElementById("schedule-event-details");
const eventTitle = document.getElementById("schedule-event-title");
const eventTime = document.getElementById("schedule-event-time");
const eventLocation = document.getElementById("schedule-event-location");
const eventModule = document.getElementById("schedule-event-module");
const calendarScroll = document.querySelector(".calendar-scroll");
const examList = document.getElementById("exam-list");
const examHalls = document.getElementById("exam-halls");
const scheduleTitle = document.getElementById("weekly-schedule");
const days = [
  "Saturday",
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday"
];
const pixelsPerMinute = 0.75;
const timeColumnWidth = 64;
const minDayWidth = 128;

let currentSchedule = null;
const controlsRoot = createRoot(scheduleControls);
let loadRequest = 0;
let currentCalendarStart = null;
let currentCalendarEnd = null;

function timeToMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function formatTime(minutes, compact = false) {
  const hours = Math.floor(minutes / 60) % 24;
  const suffix = compact ? "" : ":" + String(minutes % 60).padStart(2, "0");
  return (hours % 12 || 12) + suffix + (hours < 12 ? " AM" : " PM");
}

function formatRange(start, end) {
  return `${formatTime(start)}–${formatTime(end)}`;
}

function getNowMinutes() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function getTodayIndex() {
  return (new Date().getDay() + 1) % 7;
}

function showsCurrentWeek() {
  return Boolean(currentSchedule) && currentSchedule.semester === defaultSemester;
}

function getGroupsForKind(kind) {
  if (kind === "exam") return [];
  return kind === "lecture"
    ? currentSchedule.lectureGroups
    : currentSchedule.practicalGroups;
}

function groupKey(kind) {
  return accountKey(currentSchedule.semester + ":group:" + kind);
}

function preferredGroup(kind) {
  const groups = getGroupsForKind(kind);
  try {
    const saved = localStorage.getItem(groupKey(kind));
    if (groups.includes(saved)) return saved;
  } catch {}
  return groups[0] ?? "";
}

const kinds = ["lecture", "practical", "exam"];

function ScheduleControls() {
  const [{ kind, group }, setSelection] = useState(() => ({
    kind: "lecture", group: preferredGroup("lecture")
  }));
  const previousKind = useRef(kind);
  const groups = getGroupsForKind(kind);

  // Keep the existing timetable and exam renderers outside the React root.
  useLayoutEffect(() => {
    const direction = Math.sign(kinds.indexOf(kind) - kinds.indexOf(previousKind.current));
    previousKind.current = kind;
    const exams = kind === "exam";
    scheduleTitle.textContent = exams ? "Exam schedule" : "Weekly schedule";
    calendarScroll.hidden = exams;
    examList.hidden = !exams;
    examHalls.hidden = !exams;

    let active = true;
    let animation;
    if (exams) {
      displayExams(() => active).then(() => {
        if (active) animation = enterView(examList, direction);
      });
    } else {
      displaySchedule(kind, group);
      animation = enterView(calendarScroll, direction);
    }

    function refresh() {
      if (!document.hidden && !exams) updateNowLine(kind, group);
    }
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      animation?.cancel();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [kind, group]);

  function changeGroup(event) {
    const group = event.target.value;
    try { localStorage.setItem(groupKey(kind), group); } catch {}
    setSelection({ kind, group });
  }

  const labels = { lecture: "Lectures", practical: currentSchedule.practicalLabel, exam: "Exams" };
  const buttons = h(ViewTabs, {
    selected: kind,
    items: kinds.map(value => ({ value, label: labels[value], attributes: { "data-kind": value } })),
    onSelect: value => setSelection({ kind: value, group: preferredGroup(value) })
  });
  const controls = [
    h("div", { key: "tabs", className: "segmented-control", role: "group", "aria-label": "Schedule type" }, buttons)
  ];
  if (groups.length) {
    controls.push(
      h("label", { key: "label", htmlFor: "schedule-group" }, kind === "lecture" ? "Lecture group" : "Student group"),
      h("select", { key: "group", id: "schedule-group", value: group, onChange: changeGroup },
        groups.map(value => h("option", { key: value, value }, value)))
    );
  }
  return controls;
}

function getVisibleEntries(selectedKind, selectedGroup) {
  const groups = getGroupsForKind(selectedKind);
  return currentSchedule.entries.filter(entry => {
    if (entry.kind !== selectedKind) {
      return false;
    }

    return groups.length === 0
      || entry.group === selectedGroup
      || entry.group === "common";
  });
}

function getCalendarRange(entries, nowMinutes) {
  let start = 9 * 60;
  let end = 18 * 60;

  if (entries.length > 0) {
    const starts = entries.map(entry => timeToMinutes(entry.start));
    const ends = entries.map(entry => timeToMinutes(entry.end));
    start = Math.floor(Math.min(...starts) / 60) * 60;
    end = Math.ceil(Math.max(...ends) / 60) * 60;
  }

  if (nowMinutes !== null) {
    start = Math.min(start, Math.floor(nowMinutes / 60) * 60);
    end = Math.max(end, Math.ceil(nowMinutes / 60) * 60);
  }

  return { start, end };
}

function getDayLayout(entries) {
  const events = entries.map(entry => ({
    entry,
    start: timeToMinutes(entry.start),
    end: timeToMinutes(entry.end)
  })).sort((first, second) => first.start - second.start);
  const blocks = [];

  for (const event of events) {
    let block = blocks.at(-1);
    if (!block || event.start >= block.end) {
      block = { end: event.end, laneEnds: [], events: [] };
      blocks.push(block);
    }

    // A lane is free when its previous class has ended.
    const freeLane = block.laneEnds.findIndex(end => end <= event.start);
    const lane = freeLane === -1 ? block.laneEnds.length : freeLane;
    block.laneEnds[lane] = event.end;
    block.end = Math.max(block.end, event.end);
    block.events.push({ ...event, lane });
  }

  return blocks;
}

function showEventModule(entry) {
  if (!eventModule) return;
  const semester = currentSchedule?.semester;
  eventModule.replaceChildren();
  eventModule.hidden = !(entry.subjectId && semester);
  if (eventModule.hidden) return;
  const link = document.createElement("a");
  link.href = `library.html?semester=${encodeURIComponent(semester)}&module=${encodeURIComponent(entry.subjectId)}`;
  link.textContent = "Open this module in the library";
  eventModule.append(link);
}

function createEvent({ entry, start, end, lane }, calendarStart, laneCount) {
  const event = document.createElement("button");
  const title = document.createElement("strong");
  const time = document.createElement("span");
  const location = document.createElement("span");

  event.type = "button";
  event.className = `calendar-event ${entry.kind}`;
  if (entry.subjectId) event.dataset.subjectId = entry.subjectId;
  event.classList.toggle("compact", end - start <= 60);
  event.setAttribute("aria-haspopup", "dialog");
  event.style.top = `${(start - calendarStart) * pixelsPerMinute}px`;
  event.style.height = `${(end - start) * pixelsPerMinute}px`;

  if (laneCount > 1) {
    const laneWidth = 100 / laneCount;
    event.style.left = `calc(${lane * laneWidth}% + 4px)`;
    event.style.right = `calc(${(laneCount - lane - 1) * laneWidth}% + 4px)`;
  }

  title.textContent = entry.subject;
  time.className = "event-time";
  time.textContent = formatRange(start, end);
  location.className = "event-location";
  location.textContent = entry.location;
  event.append(title, time);

  if (entry.location) {
    event.append(location);
  }

  event.addEventListener("click", () => {
    eventTitle.textContent = entry.subject;
    eventTime.textContent = `${entry.day}, ${formatRange(start, end)}`;
    eventLocation.textContent = entry.location;
    eventLocation.hidden = !entry.location;
    showEventModule(entry);
    eventDetails.showModal();
  });

  return event;
}

// Exam dates are not weekly classes, so they get a dated list in the same
// panel instead of a place on the week grid.
async function displayExams(isActive) {
  const semester = currentSchedule.semester;
  examList.replaceChildren();
  showSkeleton(scheduleStatus, `Loading Semester ${semester} exams…`);
  try {
    await loadExamData();
  } catch {
    if (isActive()) scheduleStatus.textContent = "Could not load exam dates.";
    return;
  }
  if (!isActive()) return;
  // Halls are listed even when no dates are out yet: the faculty sheet names a
  // room per subject before it announces when the paper is.
  const hallCount = renderExamHalls(examHalls, semester);
  if (!renderExamList(examList, semester)) {
    scheduleStatus.textContent = hallCount ? "" : `No exam dates for Semester ${semester} yet.`;
    const note = document.createElement("p");
    const link = document.createElement("a");
    note.className = "exam-empty";
    link.href = `exams.html?semester=${semester}`;
    link.textContent = "Open the exams page";
    note.append("Midterm and final dates will show here once they are added. ", link);
    examList.append(note);
    return;
  }

  scheduleStatus.textContent = "";
}

function displaySchedule(kind, group) {
  const visibleEntries = getVisibleEntries(kind, group);
  const dayLayouts = days.map(day => getDayLayout(visibleEntries.filter(entry => entry.day === day)));
  const laneCounts = dayLayouts.map(blocks => Math.max(1, ...blocks.map(block => block.laneEnds.length)));
  const totalLanes = laneCounts.reduce((total, count) => total + count, 0);
  const columns = [
    `${timeColumnWidth}px`,
    ...laneCounts.map(count => `minmax(${count * minDayWidth}px, ${count}fr)`)
  ];
  weekCalendar.style.setProperty("--calendar-width", `${timeColumnWidth + totalLanes * minDayWidth}px`);
  weekCalendar.style.setProperty("--calendar-columns", columns.join(" "));

  const nowMinutes = showsCurrentWeek() ? getNowMinutes() : null;
  const { start: calendarStart, end: calendarEnd } = getCalendarRange(visibleEntries, nowMinutes);
  currentCalendarStart = calendarStart;
  currentCalendarEnd = calendarEnd;
  const calendarHeight = (calendarEnd - calendarStart) * pixelsPerMinute;
  const hourHeight = 60 * pixelsPerMinute;

  calendarDays.textContent = "";
  calendarBody.textContent = "";
  calendarBody.style.setProperty("--calendar-height", `${calendarHeight}px`);
  calendarBody.style.setProperty("--hour-height", `${hourHeight}px`);
  scheduleStatus.textContent = currentSchedule.entries.length === 0
    ? `No schedule for Semester ${currentSchedule.semester} yet.`
    : visibleEntries.length === 0
      ? "No classes in this selection."
      : "";

  calendarDays.append(document.createElement("div"));

  for (const day of days) {
    const heading = document.createElement("div");
    heading.className = "calendar-day-heading";
    heading.textContent = day.slice(0, 3);
    calendarDays.append(heading);
  }

  const timeColumn = document.createElement("div");
  timeColumn.className = "time-column";

  for (let minutes = calendarStart; minutes <= calendarEnd; minutes += 60) {
    const label = document.createElement("span");
    label.className = "time-label";
    label.style.top = `${(minutes - calendarStart) * pixelsPerMinute}px`;
    label.textContent = formatTime(minutes, true);
    timeColumn.append(label);
  }

  calendarBody.append(timeColumn);

  for (const blocks of dayLayouts) {
    const dayColumn = document.createElement("div");
    dayColumn.className = "day-column";

    for (const block of blocks) {
      for (const event of block.events) {
        dayColumn.append(createEvent(event, calendarStart, block.laneEnds.length));
      }
    }

    calendarBody.append(dayColumn);
  }

  markOverflowingCards();
  displayNowLine(nowMinutes);
  const today = calendarDays.querySelector("[aria-current]");
  if (today && calendarScroll.clientWidth < calendarScroll.scrollWidth) {
    calendarScroll.scrollLeft = today.getBoundingClientRect().left -
      calendarScroll.getBoundingClientRect().left + calendarScroll.scrollLeft - timeColumnWidth;
  }
}

// A short card that still runs out of room drops the time line rather than clipping it.
function markOverflowingCards() {
  for (const card of calendarBody.querySelectorAll(".calendar-event.compact")) {
    if (card.scrollHeight > card.clientHeight + 1) {
      card.classList.add("tight");
    }
  }
}

function displayNowLine(nowMinutes) {
  const existing = calendarBody.querySelector(".now-line");
  existing?.remove();

  if (nowMinutes === null) {
    return;
  }

  const index = getTodayIndex();
  calendarDays.children[index + 1].setAttribute("aria-current", "date");
  const column = calendarBody.querySelectorAll(".day-column")[index];
  if (!column) {
    return;
  }

  const line = document.createElement("div");
  line.className = "now-line";
  line.setAttribute("aria-hidden", "true");
  line.style.top = `${(nowMinutes - currentCalendarStart) * pixelsPerMinute}px`;
  column.append(line);
}

function updateNowLine(kind, group) {
  const line = calendarBody.querySelector(".now-line");
  if (calendarScroll.hidden || !line || currentCalendarStart === null) {
    return;
  }

  if (!calendarDays.children[getTodayIndex() + 1]?.hasAttribute("aria-current")) {
    displaySchedule(kind, group);
    return;
  }
  const nowMinutes = getNowMinutes();
  const outsideRange = nowMinutes < currentCalendarStart || nowMinutes > currentCalendarEnd;
  line.hidden = outsideRange || !showsCurrentWeek();

  if (!line.hidden) {
    line.style.top = `${(nowMinutes - currentCalendarStart) * pixelsPerMinute}px`;
  }
}

function clearSchedule() {
  currentSchedule = null;
  controlsRoot.render(null);
  calendarDays.textContent = "";
  calendarBody.textContent = "";
  examList.replaceChildren();
  examList.hidden = true;
  examHalls.replaceChildren();
  examHalls.hidden = true;
  calendarScroll.hidden = false;
}

async function openSemester(semester) {
  const request = ++loadRequest;
  clearSchedule();
  scheduleHeading.textContent = `Semester ${semester}`;
  showSkeleton(scheduleStatus, `Loading Semester ${semester}…`);
  history.replaceState(null, "", `?semester=${semester}`);
  setNavigationSemester(semester);

  try {
    const schedule = await loadScheduleData(semester);
    if (request !== loadRequest) {
      return;
    }

    currentSchedule = schedule;
    controlsRoot.render(h(ScheduleControls, { key: semester }));
  } catch (error) {
    if (request === loadRequest) {
      clearSchedule();
      scheduleStatus.textContent = error.message;
    }
  }
}

whenSignedIn(() => openSemester(getSelectedSemester()));
