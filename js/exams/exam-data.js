export const types = { midterm: "Midterm", final: "Final", practical: "Practical" };

const COLUMNS = "id, semester, subject_id, exam_type, exam_date";
let hallsRequest;

export function loadExamHalls() {
  if (window.examHalls) return Promise.resolve();
  hallsRequest ??= loadScript("content/exams.js").catch(error => {
    hallsRequest = undefined;
    throw error;
  });
  return hallsRequest;
}

export function courseNames(catalog) {
  const courses = new Map();
  for (const subject of catalog.subjects ?? catalog.lectures.map(lecture => lecture.subject)) {
    courses.set(subject.id, subject.title);
  }
  return courses;
}

function examFromRow(row, courses) {
  return {
    id: row.id,
    semester: row.semester,
    subjectId: row.subject_id,
    subject: courses?.get(row.subject_id) ?? row.subject_id,
    type: row.exam_type,
    date: row.exam_date
  };
}

export async function loadExams(semester, courses) {
  const { data, error } = await supabaseClient
    .from("exam_schedule")
    .select(COLUMNS)
    .eq("semester", semester)
    .order("exam_date", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw new Error(`Could not load exam dates: ${error.message}`);
  return (data ?? []).map(row => examFromRow(row, courses));
}

export async function saveExam(previous, next, courses) {
  const payload = {
    semester: next.semester,
    subject_id: next.subjectId,
    exam_type: next.type,
    exam_date: next.date
  };
  const query = previous?.id
    ? supabaseClient.from("exam_schedule").update(payload).eq("id", previous.id)
    : supabaseClient.from("exam_schedule").insert(payload);
  const { data, error } = await query.select(COLUMNS).maybeSingle();
  if (error) {
    if (error.code === "23505") throw new Error("This exam is already scheduled for that day.");
    if (error.code === "42501") throw new Error("Admin access is required to change exam dates.");
    throw new Error("Could not save the exam. Please try again.");
  }
  if (!data) {
    const stale = new Error("This exam was already removed. The list has been refreshed.");
    stale.stale = true;
    throw stale;
  }
  return examFromRow(data, courses);
}

export async function deleteExam(exam) {
  const { data, error } = await supabaseClient
    .from("exam_schedule")
    .delete()
    .eq("id", exam.id)
    .select("id");
  if (error) {
    if (error.code === "42501") throw new Error("Admin access is required to delete exam dates.");
    throw new Error("Could not delete the exam. Please try again.");
  }
  if (!data?.length) {
    const stale = new Error("This exam was already removed. The list has been refreshed.");
    stale.stale = true;
    throw stale;
  }
}
