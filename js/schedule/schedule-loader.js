// One timetable shape for every semester. content/<semester>/schedule.js fills
// window.scheduleData, and everything below validates and normalizes it, so the
// renderer in schedule.js never needs to know which semester it is drawing.
//
// window.scheduleData = {
//   semester: "401",
//   lectureGroups: [],            // [] when one set of lectures serves everyone
//   practicalGroups: ["A", "B"],  // [] when there are no split groups
//   practicalLabel: "Clinical rounds",
//   entries: [{
//     kind: "lecture",            // "lecture" or "practical"
//     group: null,                // null for everyone, "common" for every group,
//                                 // or a group id from the lists above
//     day: "Sunday",              // Saturday … Friday
//     start: "09:00",             // 24-hour HH:MM
//     end: "10:55",
//     subject: "Medicine 401",
//     location: "220 SS",         // optional, "" when the sheet gives none
//     subjectId: "med401"         // optional: the catalog module this block is for
//   }]
// };
const scheduleDays = [
  "Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"
];

function scheduleMinutes(value) {
  const match = String(value ?? "").match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function scheduleTime(value) {
  const minutes = scheduleMinutes(value);
  if (minutes === null) return null;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function normalizeScheduleEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  const kind = entry.kind === "practical" ? "practical" : entry.kind === "lecture" ? "lecture" : null;
  const day = scheduleDays.includes(entry.day) ? entry.day : null;
  const start = scheduleTime(entry.start);
  const end = scheduleTime(entry.end);
  const subject = String(entry.subject ?? "").trim();
  if (!kind || !day || !start || !end || !subject) return null;
  if (scheduleMinutes(start) >= scheduleMinutes(end)) return null;
  const group = entry.group === null || entry.group === undefined || entry.group === ""
    ? null
    : String(entry.group);
  return {
    kind,
    group,
    day,
    start,
    end,
    subject,
    location: String(entry.location ?? "").trim(),
    subjectId: entry.subjectId ? String(entry.subjectId) : null
  };
}

function scheduleGroups(entries, kind) {
  const groups = [];
  for (const entry of entries) {
    if (entry.kind !== kind || !entry.group || entry.group === "common") continue;
    if (!groups.includes(entry.group)) groups.push(entry.group);
  }
  return groups;
}

function normalizeSchedule(data, semester) {
  if (!data || data.semester !== semester) {
    throw new Error(`Schedule data for Semester ${semester} is invalid.`);
  }
  const entries = (Array.isArray(data.entries) ? data.entries : [])
    .map(normalizeScheduleEntry)
    .filter(Boolean);
  const dropped = (Array.isArray(data.entries) ? data.entries.length : 0) - entries.length;
  if (dropped > 0) {
    console.warn(`Semester ${semester} schedule: skipped ${dropped} entry/entries with a missing day, time or subject.`);
  }
  const lectureGroups = Array.isArray(data.lectureGroups) && data.lectureGroups.length
    ? data.lectureGroups.map(String)
    : scheduleGroups(entries, "lecture");
  const practicalGroups = Array.isArray(data.practicalGroups) && data.practicalGroups.length
    ? data.practicalGroups.map(String)
    : scheduleGroups(entries, "practical");
  return {
    semester,
    lectureGroups,
    practicalGroups,
    practicalLabel: String(data.practicalLabel || "Practicals"),
    entries
  };
}

async function loadScheduleData(semester) {
  const cache = semesterCache(semester, "schedule");
  const cached = cache.read();
  if (cached?.semester === semester && Array.isArray(cached.entries)) return cached;
  await loadScript(`content/${semester}/schedule.js`).catch(() => {
    throw new Error(`Schedule data for Semester ${semester} could not be loaded.`);
  });
  const schedule = normalizeSchedule(window.scheduleData, semester);
  cache.save(schedule);
  return schedule;
}
