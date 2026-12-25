function rxAccountEmail() {
  return String(rxSession?.user.email ?? "").trim().toLowerCase();
}

function topicFromRow(row) {
  // Earlier imports (including 201) put Telegram URLs in the general fields.
  const telegram = /^https?:\/\/(?:www\.)?(?:t\.me|telegram\.me|telegram\.org)\//i;
  const telegramSheet = !row.telegram_sheet_url && telegram.test(row.sheet_url);
  const telegramAudio = !row.telegram_url && telegram.test(row.audio_url);
  return {
    id: row.id,
    status: row.status ?? "covered",
    lectureDate: row.lecture_date ?? "",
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
    links: topicLinksNormalise(row.links),
    position: row.position ?? 0
  };
}

function topicToRow(topic, semester) {
  // The typed list wins when it has anything in it. The older columns are then
  // written from it, so one save keeps both shapes saying the same thing.
  const typed = topicLinksNormalise(topic.links);
  const links = typed.length ? typed : topicLinksFromLegacy(topic);
  const ofKind = kind => links.filter(link => link.kind === kind);
  const drive = ofKind("drive");
  const telegram = ofKind("telegram");
  return {
    id: topic.id,
    ...(topicStatusAvailable && {
      status: topic.status ?? "covered",
      lecture_date: topic.status === "upcoming" ? topic.lectureDate || null : null
    }),
    semester,
    kind: topic.kind === "clinical" ? "clinical" : "lecture",
    ...(newsTagsAvailable && { exam_scope: topic.examScope || null }),
    subject_id: topic.subjectId || null,
    ...(newsTagsAvailable && { branch: topic.branch || null }),
    lecture_id: topic.lectureId === topic.id ? null : topic.lectureId || null,
    title: String(topic.title ?? "").trim(),
    note: topic.note || null,
    sheet_url: drive[0]?.url ?? null,
    sheet_label: drive[0]?.label || null,
    audio_url: drive[1]?.url ?? null,
    ...(telegramSheetsAvailable && { telegram_sheet_url: telegram[0]?.url ?? null }),
    telegram_url: telegram[1]?.url ?? null,
    ...(typedLinksAvailable && { links }),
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
let topicStatusAvailable = true;
let newsTagsAvailable = true;
let telegramSheetsAvailable = true;
let typedLinksAvailable = true;
async function loadNewsFromStore(semester) {
  const [topics, items, imports] = await Promise.all([
    supabaseClient.from("news_topics")
      .select("id, kind, subject_id, lecture_id, title, note, sheet_url, sheet_label, audio_url, telegram_url, position"
        + (typedLinksAvailable ? ", links" : "")
        + (topicStatusAvailable ? ", status, lecture_date" : "")
        + (telegramSheetsAvailable ? ", telegram_sheet_url" : "")
        + (newsTagsAvailable ? ", exam_scope, branch" : ""))
      .eq("semester", semester).eq("hidden", false).order("position").order("id"),
    supabaseClient.from("news_items")
      .select("id, title, body, link_url, link_label, updated_at, position" + (newsTagsAvailable ? ", subject_ids" : ""))
      .eq("semester", semester).eq("hidden", false).order("position").order("id"),
    supabaseClient.from("news_imports").select("semester").eq("semester", semester)
  ]);
  // Keep older installations readable until the bulletin schema is updated.
  if (topicStatusAvailable && topics.error?.code === "42703" && /status|lecture_date/.test(topics.error.message)) {
    topicStatusAvailable = false;
    return loadNewsFromStore(semester);
  }
  if (typedLinksAvailable && topics.error?.code === "42703" && /\blinks\b/.test(topics.error.message)) {
    typedLinksAvailable = false;
    return loadNewsFromStore(semester);
  }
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

// Keep the loaded order separate from any drag preview.
const bulletinTopics = new Map();

// Both pages use the same original bulletin until it has been imported.
async function loadBulletin(semester) {
  const cache = semesterCache(semester, "bulletin");
  const stored = await loadNewsFromStore(semester);
  const populated = stored && (stored.topics.length || stored.items.length);
  const useOriginal = !stored || (!stored.imported && !populated);
  let needsImport = stored && !stored.imported && !(stored.legacy && populated);
  const original = (useOriginal || needsImport)
    ? await loadSemesterData(semester, "news", "newsDataBySemester", "News")
    : null;
  const bulletin = useOriginal ? original : stored;
  // Reuse only display data. Editing and notification targets require a fresh read.
  cache.save({
    items: bulletin.items.filter(item => !item.subjectIds?.length),
    topics: bulletin.topics.map(({ id, lectureId, subjectId, branch, status }) => ({ id, lectureId, subjectId, branch, status }))
  });
  bulletinTopics.set(semester, bulletin.topics.map(topic => ({ ...topic })));
  return {
    ...bulletin,
    useOriginal,
    writable: Boolean(stored),
    canImport: needsImport && (original.items.length || original.topics.length),
    async ensureStored() {
      if (!needsImport) return;
      await seedNewsStore(original, semester);
      if (useOriginal) {
        bulletinTopics.set(semester, original.topics.map(topic => topicFromRow(topicToRow(topic, semester))));
      }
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

// Section boundaries depend on catalog aliases and branches that aren't in
// Postgres. Rebuild the Library's modules and use the same coverage rules.
function matchesCoveredSection(semester, topics, ids) {
  const catalog = window.libraryCatalog;
  if (catalog?.semester !== semester) return false;
  const { subjects = [], lectures, aliases = {} } = catalog;
  const byId = new Map(lectures.map(lecture => [lecture.id, lecture]));
  const bySubject = new Map(subjects.map(subject => [subject.id, subject]));
  const modules = new Map();
  for (const lecture of lectures) {
    const subject = bySubject.get(lecture.subjectId) ?? lecture.subject;
    const key = (lecture.module ?? subject).id;
    if (!modules.has(key)) modules.set(key, { subjects: [], lectures: [] });
    const group = modules.get(key);
    group.lectures.push(lecture);
    if (!group.subjects.some(item => item.id === subject.id)) group.subjects.push(subject);
  }
  for (const subject of subjects) {
    if (!modules.has(subject.id)) modules.set(subject.id, { subjects: [subject], lectures: [] });
  }
  for (const group of modules.values()) {
    const members = moduleTopics(group, topics, aliases);
    if (!members.some(topic => topic.id === ids[0])) continue;
    const sections = groupCoveredTopics(group.subjects, members, byId, aliases, true);
    if (sections.some(section => topicOrderLists(section.topics).some(list =>
      list.length === ids.length && list.every((topic, index) => topic.id === ids[index])))) return true;
  }
  return false;
}

async function reorderTopics(semester, originalIds, orderedIds) {
  const topics = bulletinTopics.get(semester);
  const valid = ids => Array.isArray(ids) && ids.length >= 2 &&
    ids.every(id => typeof id === "string" && id.trim()) && new Set(ids).size === ids.length;
  if (!topics || !valid(originalIds) || !valid(orderedIds) ||
      originalIds.length !== orderedIds.length || !orderedIds.every(id => originalIds.includes(id)) ||
      !matchesCoveredSection(semester, topics, originalIds)) {
    throw new Error("Check the section and refresh before reordering topics.");
  }
  const { error } = await supabaseClient.rpc("reorder_topics", {
    p_semester: semester,
    p_original_ids: originalIds,
    p_ordered_ids: orderedIds,
    p_snapshot: topics.map(topic => [topic.id, topic.subjectId || "", topic.branch || "", topic.lectureId || "",
      ...(topic.status === "upcoming" ? ["upcoming"] : [])])
  });
  if (error?.code === "PT409") throw new Error("Topics changed. Refresh and try again.");
  if (error) throw new Error(`Topic order was not saved: ${error.message}`);
}

async function saveNewsTopic(topic, semester) {
  if (!topicStatusAvailable && topic.status === "upcoming") {
    throw new Error("Apply the Next Lecture database update and reload before announcing lectures.");
  }
  if (!typedLinksAvailable && topicLinks(topic).some(link => link.kind === "youtube")) {
    throw new Error("Saving a YouTube link needs the topic links database update. Your changes are still here.");
  }
  if (!telegramSheetsAvailable && topic.telegramSheetUrl && topic.sheetUrl) {
    throw new Error("Saving both lecture links requires the topic links database update. Your changes are still here.");
  }
  const { id, position, ...fields } = topicToRow(topic, semester);
  const existing = bulletinTopics.get(semester)?.some(entry => entry.id === id);
  const table = supabaseClient.from("news_topics");
  // A form may predate another editor's reorder. Only inserts set position.
  const { error } = existing
    ? await table.update(fields).eq("id", id).eq("semester", semester).eq("hidden", false).select("id").single()
    : await table.insert({ id, position, ...fields });
  if (error) throw new Error(`The topic was not saved: ${error.message}`);
}

async function markTopicCovered(id, semester) {
  // Change only the status fields so concurrent edits and reorders survive.
  const { error } = await supabaseClient.from("news_topics")
    .update({ status: "covered", lecture_date: null })
    .eq("id", id).eq("semester", semester).eq("hidden", false).eq("status", "upcoming")
    .select("id").single();
  if (error) throw new Error("Could not mark this topic as covered. Refresh and try again.");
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
