function rxAccountEmail() {
  return String(rxSession?.user.email ?? "").trim().toLowerCase();
}

// The database owns the rule: the owner may edit every semester, an admin only
// the semesters on their row. Each page asks about the semester it is showing.
async function rxIsSemesterAdmin(semester) {
  try {
    const { data, error } = await supabaseClient.rpc("is_semester_admin", { p_semester: semester });
    return !error && data === true;
  } catch { return false; }
}

function topicFromRow(row) {
  // Earlier imports (including 201) put Telegram URLs in the general fields.
  const telegram = /^https?:\/\/(?:www\.)?(?:t\.me|telegram\.me|telegram\.org)\//i;
  const telegramSheet = !row.telegram_sheet_url && telegram.test(row.sheet_url);
  const telegramAudio = !row.telegram_url && telegram.test(row.audio_url);
  return {
    id: row.id,
    kind: row.kind === "clinical" ? "clinical" : "lecture",
    examScope: row.exam_scope ?? "",
    subjectId: row.subject_id ?? "",
    branch: row.branch ?? "",
    lectureId: row.lecture_id ?? "",
    title: row.title ?? "",
    note: row.note ?? "",
    sheetUrl: telegramSheet ? "" : row.sheet_url ?? "",
    sheetLabel: row.sheet_label ?? "",
    audioUrl: telegramAudio ? "" : row.audio_url ?? "",
    telegramSheetUrl: telegramSheet ? row.sheet_url : row.telegram_sheet_url ?? "",
    telegramUrl: telegramAudio ? row.audio_url : row.telegram_url ?? "",
    position: row.position ?? 0
  };
}

function topicToRow(topic, semester) {
  return {
    id: topic.id,
    semester,
    kind: topic.kind === "clinical" ? "clinical" : "lecture",
    ...(newsTagsAvailable && { exam_scope: topic.examScope || null }),
    subject_id: topic.subjectId || null,
    ...(newsTagsAvailable && { branch: topic.branch || null }),
    lecture_id: topic.lectureId === topic.id ? null : topic.lectureId || null,
    title: String(topic.title ?? "").trim(),
    note: topic.note || null,
    sheet_url: topic.sheetUrl || (!telegramSheetsAvailable && topic.telegramSheetUrl) || null,
    sheet_label: topic.sheetLabel || null,
    audio_url: topic.audioUrl || null,
    ...(telegramSheetsAvailable && { telegram_sheet_url: topic.telegramSheetUrl || null }),
    telegram_url: topic.telegramUrl || null,
    position: Number.isFinite(topic.position) ? topic.position : 0,
    hidden: false,
    updated_at: new Date().toISOString()
  };
}

function newsItemFromRow(row) {
  return {
    id: row.id,
    title: row.title ?? "",
    updatedAt: row.updated_at,
    subjectIds: row.subject_ids ?? (row.id === "402-news-incision" ? ["sur402-1", "gyna402"] : []),
    body: row.body ?? "",
    linkUrl: row.link_url ?? "",
    linkLabel: row.link_label ?? "",
    position: row.position ?? 0
  };
}

function newsItemToRow(item, semester) {
  return {
    id: item.id,
    semester,
    title: String(item.title ?? "").trim(),
    ...(newsTagsAvailable && { subject_ids: item.subjectIds ?? [] }),
    body: item.body || null,
    link_url: item.linkUrl || null,
    link_label: item.linkLabel || null,
    position: Number.isFinite(item.position) ? item.position : 0,
    hidden: false,
    updated_at: new Date().toISOString()
  };
}

// Read only published fields. The marker distinguishes a deliberately empty
// feed from a semester whose initial import has never run. It also covers the
// columns later schema updates added (subject tags, exam scope, branch): an
// older database answers with 42703 and the page reloads without them.
let newsTagsAvailable = true;
let telegramSheetsAvailable = true;
async function loadNewsFromStore(semester) {
  const [topics, items, imports] = await Promise.all([
    supabaseClient.from("news_topics")
      .select("id, kind, subject_id, lecture_id, title, note, sheet_url, sheet_label, audio_url, telegram_url, position"
        + (telegramSheetsAvailable ? ", telegram_sheet_url" : "")
        + (newsTagsAvailable ? ", exam_scope, branch" : ""))
      .eq("semester", semester).eq("hidden", false).order("position").order("id"),
    supabaseClient.from("news_items")
      .select("id, title, body, link_url, link_label, updated_at, position" + (newsTagsAvailable ? ", subject_ids" : ""))
      .eq("semester", semester).eq("hidden", false).order("position").order("id"),
    supabaseClient.from("news_imports").select("semester").eq("semester", semester)
  ]);
  // Keep older installations readable until the bulletin schema is updated.
  if (telegramSheetsAvailable && topics.error?.code === "42703" && topics.error.message.includes("telegram_sheet_url")) {
    telegramSheetsAvailable = false;
    return loadNewsFromStore(semester);
  }
  if (newsTagsAvailable && [topics, items].some(result => result.error?.code === "42703")) {
    newsTagsAvailable = false;
    return loadNewsFromStore(semester);
  }
  const missing = error => ["42P01", "PGRST205"].includes(error?.code);
  if (missing(topics.error) && missing(items.error)) return null;
  const error = topics.error || items.error || (!missing(imports.error) && imports.error);
  if (error) throw new Error("News could not be refreshed. Please try again.");
  return {
    imported: Boolean(imports.data?.length),
    legacy: missing(imports.error),
    topics: topics.data.map(topicFromRow),
    items: items.data.map(newsItemFromRow)
  };
}

// Both pages use the same original bulletin until it has been imported.
async function loadBulletin(semester) {
  const stored = await loadNewsFromStore(semester);
  const populated = stored && (stored.topics.length || stored.items.length);
  const useOriginal = !stored || (!stored.imported && !populated);
  let needsImport = stored && !stored.imported && !(stored.legacy && populated);
  const original = (useOriginal || needsImport)
    ? await loadSemesterData(semester, "news", "newsDataBySemester", "News")
    : null;
  return {
    ...(useOriginal ? original : stored),
    useOriginal,
    writable: Boolean(stored),
    canImport: needsImport && (original.items.length || original.topics.length),
    async ensureStored() {
      if (!needsImport) return;
      await seedNewsStore(original, semester);
      needsImport = false;
    }
  };
}

async function seedNewsStore(data, semester) {
  const { error } = await supabaseClient.rpc("seed_news", {
    p_semester: semester,
    p_topics: data.topics.map((topic, position) => topicToRow({ ...topic, position }, semester)),
    p_items: data.items.map((item, position) => newsItemToRow({ ...item, position }, semester))
  });
  if (error) throw new Error("News import failed. Check the database setup and retry.");
}

async function saveNewsTopic(topic, semester) {
  if (!telegramSheetsAvailable && topic.telegramSheetUrl && topic.sheetUrl) {
    throw new Error("Saving both lecture links requires the topic links database update. Your changes are still here.");
  }
  const { error } = await supabaseClient
    .from("news_topics")
    .upsert(topicToRow(topic, semester), { onConflict: "id" });
  if (error) throw new Error(`The topic was not saved: ${error.message}`);
}

// A delete is a flag, not a lost row: the entry disappears from the page and
// can be put back from the table if it was a mistake.
async function hideNewsTopic(id) {
  const { error } = await supabaseClient
    .from("news_topics")
    .update({ hidden: true, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(`The topic was not deleted: ${error.message}`);
}

async function saveNewsItem(item, semester) {
  const { error } = await supabaseClient
    .from("news_items")
    .upsert(newsItemToRow(item, semester), { onConflict: "id" });
  if (error) throw new Error(`The news entry was not saved: ${error.message}`);
}

async function hideNewsItem(id) {
  const { error } = await supabaseClient
    .from("news_items")
    .update({ hidden: true, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(`The news entry was not deleted: ${error.message}`);
}

async function listSiteAdmins() {
  const { data, error } = await supabaseClient
    .from("site_admins")
    .select("email, semesters, created_at")
    .order("email", { ascending: true });
  if (error) throw new Error(`The admin list could not be read: ${error.message}`);
  // semesters is null for an admin who may edit every semester.
  return (data ?? []).map(row => ({ email: row.email, semesters: row.semesters ?? null }));
}

async function addSiteAdmin(email, semesters) {
  const clean = String(email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    throw new Error("That is not an email address.");
  }
  const scope = Array.isArray(semesters) && semesters.length ? semesters : null;
  const { error } = await supabaseClient
    .from("site_admins")
    .insert({ email: clean, semesters: scope, added_by: rxAccountEmail() });
  if (error) {
    if (error.code === "23505") throw new Error("That email is already an admin.");
    throw new Error(`That email was not added: ${error.message}`);
  }
  return clean;
}

async function removeSiteAdmin(email) {
  const clean = String(email ?? "").trim().toLowerCase();
  if (clean === rxAccountEmail()) throw new Error("The owner cannot be removed.");
  const { error } = await supabaseClient
    .from("site_admins")
    .delete()
    .eq("email", clean);
  if (error) throw new Error(`That email was not removed: ${error.message}`);
}
