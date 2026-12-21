// Deadlines run through the end of the selected day in Cairo.
const cairoDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Cairo" });
function deadlineLabel(date, now = new Date()) {
  const day = new Date(date + "T12:00Z").toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Cairo"
  });
  const soon = cairoDay.format(new Date(now.getTime() + 48 * 3600000));
  const state = date < cairoDay.format(now) ? "Overdue" : date < soon ? "Due soon" : "Upcoming";
  return { state, day };
}

async function openAssignments(semester, adminReady, setUpdateCount) {
  const panel = document.querySelector(".assignment-panel");
  const active = document.getElementById("active-assignments");
  const completed = document.getElementById("completed-assignments");
  const status = document.getElementById("assignment-status");
  const progress = progressStore("assignment", semester);
  const subjects = new Map();
  const cache = semesterCache(semester, "assignments");
  let rows = cache.read();
  let editor;

  function render() {
    active.replaceChildren();
    completed.replaceChildren();
    for (const row of rows) {
      const done = progress.ids.has(row.id);
      const item = renderBulletinItem({
        id: row.id, title: row.title, body: row.description,
        linkUrl: row.link_url, linkLabel: "Open resource"
      }, progress, editor?.menu(row), "assignment");
      const { state, day } = deadlineLabel(row.due_date);
      const due = adminEl("time", "update-meta", (done ? "Due" : state) + " · " + day);
      due.dateTime = row.due_date;
      if (!done) due.dataset.state = state;
      if (row.subject_id) due.append(" · " + (subjects.get(row.subject_id) || row.subject_id));
      item.querySelector("label").after(due);
      (done ? completed : active).append(item);
    }
    const count = active.childElementCount;
    setUpdateCount("assignments", count);
    panel.querySelector("summary").textContent = "Completed (" + completed.childElementCount + ")";
    if (!count) active.append(adminEl("li", "empty-message", rows.length ? "All assignments completed." : "No assignments yet."));
  }

  async function loadRows() {
    const { data, error } = await supabaseClient.from("assignments")
      .select("id,title,due_date,description,subject_id,link_url")
      .eq("semester", semester).eq("hidden", false).order("due_date").order("title");
    if (error) throw error;
    rows = data;
    cache.save(rows);
  }

  try {
    if (rows) render();
    void progress.refresh();
    const [catalog, isAdmin] = await Promise.all([
      loadCatalog(semester).catch(() => null),
      adminReady,
      loadRows()
    ]);
    for (const subject of catalog?.subjects ?? []) subjects.set(subject.id, subject.title);
    for (const lecture of catalog?.lectures ?? []) {
      if (!subjects.has(lecture.subjectId)) subjects.set(lecture.subjectId, lecture.subjectTitle || lecture.subjectId);
    }
    if (isAdmin) editor = assignmentEditor(panel, semester, subjects, () => loadRows().then(render));
    render();
    progress.subscribe(render);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });
  } catch {
    active.replaceChildren();
    status.replaceChildren("Could not load assignments. ", adminButton("Retry", "admin-button", () => location.reload()));
  }
}

function assignmentEditor(panel, semester, subjects, reload) {
  const status = panel.querySelector("#assignment-status");
  const form = adminEl("form", "admin-form");
  const heading = adminEl("h3", "admin-form-title");
  const title = adminInput("title");
  const due = adminInput("dueDate", "date");
  title.required = due.required = true;
  const subject = adminEl("select");
  subject.append(new Option("General", ""));
  for (const [id, name] of subjects) subject.append(new Option(name, id));
  const description = adminEl("textarea");
  const link = adminInput("link", "url", "https://…");
  link.pattern = "https://.+";
  const actions = adminEl("div", "admin-form-actions");
  const save = adminEl("button", "primary-button", "Save assignment");
  const message = adminEl("p", "admin-form-status");
  message.setAttribute("role", "status");
  actions.append(save, adminButton("Cancel", "admin-button", () => { form.hidden = true; }));
  form.append(heading, adminField("Title", title), adminField("Due date (Cairo)", due),
    adminField("Subject (optional)", subject), adminField("Description", description),
    adminField("Resource link (HTTPS)", link), actions, message);
  form.hidden = true;
  status.after(form);
  let editing;

  function open(row) {
    editing = row;
    status.textContent = "";
    heading.textContent = row ? "Edit assignment" : "New assignment";
    title.value = row?.title ?? "";
    due.value = row?.due_date ?? "";
    if (row?.subject_id && ![...subject.options].some(option => option.value === row.subject_id)) {
      subject.append(new Option(row.subject_id, row.subject_id));
    }
    subject.value = row?.subject_id ?? "";
    description.value = row?.description ?? "";
    link.value = row?.link_url ?? "";
    formSay(form, "");
    form.hidden = false;
    title.focus();
  }

  async function write(query, success) {
    save.disabled = true;
    try {
      const { error } = await query.select("id").single();
      if (error) throw error;
      form.hidden = true;
      status.textContent = success;
      await loadAfterWrite();
    } catch (error) {
      if (!form.hidden) formSay(form, error.message, true);
      else status.textContent = error.message;
    } finally {
      save.disabled = false;
    }
  }

  async function loadAfterWrite() {
    try { await reload(); }
    catch { status.append(" Reload to refresh the list."); }
  }

  form.onsubmit = event => {
    event.preventDefault();
    if (!title.value.trim()) return formSay(form, "Enter a title.", true);
    const values = { title: title.value.trim(), due_date: due.value, subject_id: subject.value || null,
      description: description.value.trim() || null, link_url: link.value.trim() || null };
    const table = supabaseClient.from("assignments");
    const query = editing ? table.update(values).eq("id", editing.id).eq("hidden", false)
      : table.insert({ ...values, semester, id: newId(semester, "assignment") });
    void write(query, "Assignment saved.");
  };

  panel.querySelector(".update-heading").append(adminButton("+ Add", "admin-button", () => open()));
  function menu(row) {
    const controls = adminEl("div", "admin-controls");
    controls.append(adminButton("Edit", "admin-button", () => open(row)),
      adminButton("Delete", "admin-button admin-button-danger", () => {
        if (!confirm(`Remove "${row.title}" for everyone?`)) return;
        void write(supabaseClient.from("assignments").update({ hidden: true }).eq("id", row.id), "Assignment removed.");
      }));
    return createAdminMenu(row, controls);
  }
  return { menu };
}
