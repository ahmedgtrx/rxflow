// Supabase checks admin permissions for every write. These controls are for the UI.
function adminEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function adminButton(label, className, onClick) {
  const button = adminEl("button", className, label);
  button.type = "button";
  button.addEventListener("click", onClick);
  return button;
}

function adminField(labelText, control) {
  const label = adminEl("label", "admin-field");
  label.append(adminEl("span", "admin-field-label", labelText), control);
  return label;
}

function adminInput(name, type = "text", placeholder = "") {
  const input = document.createElement("input");
  input.name = name;
  input.type = type;
  input.placeholder = placeholder;
  input.autocomplete = "off";
  return input;
}

function formSay(form, text, isError = false) {
  const line = form.querySelector(".admin-form-status");
  if (!line) return;
  line.textContent = text;
  line.classList.toggle("is-error", isError);
}

function nextPosition(list) {
  return list.reduce((max, entry) => Math.max(max, Number(entry.position) || 0), -1) + 1;
}

function newId(semester, prefix) {
  const stamp = Date.now().toString(36);
  const salt = Math.random().toString(36).slice(2, 6);
  return `${semester}-${prefix}-${stamp}${salt}`;
}

function closeTopicMenus(keep) {
  for (const menu of document.querySelectorAll(".topic-admin-menu")) {
    if (menu === keep) continue;
    menu.hidden = true;
    const toggle = menu.parentElement?.querySelector(".topic-admin-toggle");
    if (toggle) toggle.setAttribute("aria-expanded", "false");
  }
}

document.addEventListener("click", (event) => {
  if (!event.target.closest?.(".topic-admin")) closeTopicMenus();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeTopicMenus();
});

// The row stays a single line for a student: only an admin ever gets the
// button, and the controls it opens are the same ones the admin module builds.
function createAdminMenu(entry, controls) {
  const host = document.createElement("div");
  const toggle = document.createElement("button");
  const menu = document.createElement("div");

  host.className = "topic-admin";
  toggle.type = "button";
  toggle.className = "topic-admin-toggle";
  toggle.textContent = "⋯";
  toggle.setAttribute("aria-haspopup", "true");
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-label", "Edit or delete " + entry.title);
  menu.className = "topic-admin-menu";
  menu.hidden = true;
  menu.append(controls);

  toggle.addEventListener("click", (event) => {
    event.stopPropagation();
    const opening = menu.hidden;
    closeTopicMenus(menu);
    menu.hidden = !opening;
    toggle.setAttribute("aria-expanded", String(opening));
  });
  menu.addEventListener("click", () => closeTopicMenus());

  host.append(toggle, menu);
  return host;
}

// Each module has its own forms. Updates has no module and posts general announcements.
function createBulletinEditor({ semester, module, getData, reload, statusHost }) {
  const subjects = module?.subjects ?? [];
  const itemName = module ? "subject news" : "general announcement";
  const adminStatus = adminEl("p", "admin-status");
  adminStatus.setAttribute("role", "status");
  adminStatus.hidden = true;
  statusHost.prepend(adminStatus);
  let otherSubjects = [];
  const topicForm = module ? buildTopicForm() : null;
  const itemForm = buildItemForm();

  function say(text, isError = false) {
    adminStatus.textContent = text;
    adminStatus.classList.toggle("is-error", isError);
    adminStatus.hidden = !text;
  }

  function fillSubjectSelect(select, selectedId) {
    select.textContent = "";
    if (subjects.length === 0) {
      const option = new Option("No subjects loaded", "");
      select.append(option);
      return;
    }
    for (const subject of subjects) {
      const option = new Option(subject.title, subject.id);
      select.append(option);
    }
    select.value = selectedId && subjects.some((s) => s.id === selectedId)
      ? selectedId
      : subjects[0].id;
  }

  // ---- The topic form -------------------------------------------------------

  function buildTopicForm() {
    const form = adminEl("form", "admin-form");
    const id = adminInput("id", "hidden");
    const title = adminInput("title", "text", "Thyroid, part 1");
    title.required = true;
    const kind = document.createElement("select");
    kind.name = "kind";
    const exam = document.createElement("select");
    exam.name = "examScope";
    exam.append(new Option("Unassigned", ""), new Option("Midterm", "midterm"),
      new Option("Final", "final"), new Option("Midterm and final", "both"));
    exam.disabled = !newsTagsAvailable;
    kind.append(new Option("Lecture", "lecture"), new Option("Clinical", "clinical"));
    const subject = document.createElement("select");
    subject.name = "subjectId";
    const lectureId = document.createElement("select");
    lectureId.name = "lectureId";
    const note = adminInput("note", "text", "Surgery · lecture 1 · lecture slides");
    const sheetLabel = adminInput("sheetLabel", "text", "Lecture");
    const sheetUrl = adminInput("sheetUrl", "url", "https://drive.google.com/...");
    const audioUrl = adminInput("audioUrl", "url", "https://drive.google.com/...");
    const telegramUrl = adminInput("telegramUrl", "url", "https://t.me/...");
    const heading = adminEl("h3", "admin-form-title", "New topic");
    const status = adminEl("p", "admin-form-status");
    status.setAttribute("role", "status");
    const save = adminEl("button", "primary-button", "Save topic");
    save.type = "submit";
    const cancel = adminButton("Cancel", "admin-button", () => closeTopicForm());

    form.append(
      id,
      heading,
      adminField("Title", title),
      adminField("Kind", kind),
      adminField("Exam coverage", exam),
      adminField("Subject", subject),
      adminField("Linked lecture (optional)", lectureId),
      adminField("Note", note),
      adminField("Sheet label", sheetLabel),
      adminField("Sheet URL", sheetUrl),
      adminField("Audio URL", audioUrl),
      adminField("Telegram URL", telegramUrl),
      adminEl("div", "admin-form-actions"),
      status
    );
    form.querySelector(".admin-form-actions").append(save, cancel);
    form.hidden = true;
    form.addEventListener("submit", submitTopicForm);
    return form;
  }

  function openTopicForm(topic) {
    topicForm.reset();
    topicForm.elements.id.value = topic?.id ?? "";
    topicForm.elements.title.value = topic?.title ?? "";
    topicForm.elements.examScope.value = topic?.examScope ?? "";
    topicForm.elements.kind.value = topic?.kind === "clinical" ? "clinical" : "lecture";
    fillSubjectSelect(topicForm.elements.subjectId, topic?.subjectId);
    const links = topicForm.elements.lectureId;
    const linkedId = topic?.lectureId === topic?.id ? "" : topic?.lectureId || "";
    links.replaceChildren(new Option("No linked lecture", ""));
    for (const lecture of module.lectures) links.append(new Option(lecture.title, lecture.id));
    if (linkedId && !module.lectures.some(lecture => lecture.id === linkedId)) {
      links.append(new Option(linkedId, linkedId));
    }
    links.value = linkedId;
    topicForm.elements.note.value = topic?.note ?? "";
    topicForm.elements.sheetLabel.value = topic?.sheetLabel ?? "";
    topicForm.elements.sheetUrl.value = topic?.sheetUrl ?? "";
    topicForm.elements.audioUrl.value = topic?.audioUrl ?? "";
    topicForm.elements.telegramUrl.value = topic?.telegramUrl ?? "";
    topicForm.dataset.position = String(topic?.position ?? "");
    topicForm.querySelector(".admin-form-title").textContent = topic ? "Edit topic" : "New topic";
    formSay(topicForm, "");
    topicForm.hidden = false;
    say("");
    topicForm.elements.title.focus();
    topicForm.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function closeTopicForm() {
    topicForm.hidden = true;
    formSay(topicForm, "");
  }

  async function submitTopicForm(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const title = form.elements.title.value.trim();
    if (!title) {
      formSay(form, "A topic needs a title.", true);
      return;
    }
    if (!subjects.some(subject => subject.id === form.elements.subjectId.value)) {
      formSay(form, "Select a subject.", true);
      return;
    }
    const existingId = form.elements.id.value;
    const position = form.dataset.position === "" || form.dataset.position === undefined
      ? nextPosition(getData().topics)
      : Number(form.dataset.position);

    const topic = {
      id: existingId || newId(semester, "admin"),
      kind: form.elements.kind.value,
      examScope: form.elements.examScope.value,
      subjectId: form.elements.subjectId.value,
      lectureId: form.elements.lectureId.value.trim(),
      title,
      note: form.elements.note.value.trim(),
      sheetLabel: form.elements.sheetLabel.value.trim(),
      sheetUrl: form.elements.sheetUrl.value.trim(),
      audioUrl: form.elements.audioUrl.value.trim(),
      telegramUrl: form.elements.telegramUrl.value.trim(),
      position
    };

    const save = form.querySelector("button[type=submit]");
    save.disabled = true;
    formSay(form, "Saving...");
    try {
      await getData().ensureStored();
      await saveNewsTopic(topic, semester);
      closeTopicForm();
      say("Topic saved.");
      await reload();
    } catch (error) {
      if (form.hidden) say(error.message, true);
      else formSay(form, error.message, true);
    } finally {
      save.disabled = false;
    }
  }

  async function deleteTopic(topic) {
    if (!confirm(`Delete "${topic.title}" from the covered topics?`)) return;
    try {
      await getData().ensureStored();
      await hideNewsTopic(topic.id);
      say("Topic deleted.");
      await reload();
    } catch (error) {
      say(error.message, true);
    }
  }

  function topicControls(topic) {
    const row = adminEl("div", "admin-controls");
    row.append(
      adminButton("Edit", "admin-button", () => openTopicForm(topic)),
      adminButton("Delete", "admin-button admin-button-danger", () => deleteTopic(topic))
    );
    return row;
  }

  // ---- The subject news form ------------------------------------------------

  function buildItemForm() {
    const form = adminEl("form", "admin-form");
    const id = adminInput("id", "hidden");
    const title = adminInput("title", "text", "Department books are on the Drive");
    title.required = true;
    const choices = adminEl("fieldset", "admin-subjects");
    if (module) {
      choices.append(adminEl("legend", "admin-field-label", "Subjects"));
      for (const subject of subjects) {
        const box = adminInput("subjectIds", "checkbox");
        box.value = subject.id;
        const label = adminEl("label");
        label.append(box, subject.title);
        choices.append(label);
      }
    }
    const body = document.createElement("textarea");
    body.name = "body";
    body.rows = 3;
    body.placeholder = "One or two lines under the title.";
    const linkLabel = adminInput("linkLabel", "text", "Open the Drive");
    const linkUrl = adminInput("linkUrl", "url", "https://drive.google.com/...");
    const heading = adminEl("h3", "admin-form-title", "New news entry");
    const status = adminEl("p", "admin-form-status");
    status.setAttribute("role", "status");
    const save = adminEl("button", "primary-button", "Save news");
    save.type = "submit";
    const cancel = adminButton("Cancel", "admin-button", () => closeItemForm());

    form.append(
      id,
      heading,
      adminField("Title", title),
      ...(module ? [choices] : []),
      adminEl("p", "admin-shared"),
      adminField("Body", body),
      adminField("Link label", linkLabel),
      adminField("Link URL", linkUrl),
      adminEl("div", "admin-form-actions"),
      status
    );
    form.querySelector(".admin-form-actions").append(save, cancel);
    form.hidden = true;
    form.addEventListener("submit", submitItemForm);
    return form;
  }

  function openItemForm(entry) {
    itemForm.reset();
    itemForm.elements.id.value = entry?.id ?? "";
    itemForm.elements.title.value = entry?.title ?? "";
    const tags = entry?.subjectIds ?? [];
    for (const box of itemForm.querySelectorAll("[name=subjectIds]")) {
      box.checked = entry ? tags.includes(box.value) : subjects.length === 1;
    }
    // Editing a shared post must keep the recipients in other modules.
    otherSubjects = tags.filter(id => !subjects.some(subject => subject.id === id));
    const hint = itemForm.querySelector(".admin-shared");
    hint.hidden = !otherSubjects.length;
    hint.textContent = "This announcement also appears in other modules. Changes apply everywhere.";
    itemForm.elements.body.value = entry?.body ?? "";
    itemForm.elements.linkLabel.value = entry?.linkLabel ?? "";
    itemForm.elements.linkUrl.value = entry?.linkUrl ?? "";
    itemForm.dataset.position = String(entry?.position ?? "");
    itemForm.querySelector(".admin-form-title").textContent = (entry ? "Edit " : "New ") + itemName;
    formSay(itemForm, "");
    itemForm.hidden = false;
    say("");
    itemForm.elements.title.focus();
    itemForm.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function closeItemForm() {
    itemForm.hidden = true;
    formSay(itemForm, "");
  }

  async function submitItemForm(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const title = form.elements.title.value.trim();
    if (!title) {
      formSay(form, "A news entry needs a title.", true);
      return;
    }
    const existingId = form.elements.id.value;
    const position = form.dataset.position === "" || form.dataset.position === undefined
      ? nextPosition(getData().items)
      : Number(form.dataset.position);

    const subjectIds = Array.from(form.querySelectorAll("[name=subjectIds]:checked"), box => box.value);
    if (module && !subjectIds.length) {
      formSay(form, "Choose at least one subject.", true);
      return;
    }
    const entry = {
      id: existingId || newId(semester, "news"),
      title,
      subjectIds: [...subjectIds, ...otherSubjects],
      body: form.elements.body.value.trim(),
      linkLabel: form.elements.linkLabel.value.trim(),
      linkUrl: form.elements.linkUrl.value.trim(),
      position
    };

    const save = form.querySelector("button[type=submit]");
    save.disabled = true;
    formSay(form, "Saving...");
    try {
      await getData().ensureStored();
      await saveNewsItem(entry, semester);
      closeItemForm();
      say("News saved.");
      await reload();
    } catch (error) {
      if (form.hidden) say(error.message, true);
      else formSay(form, error.message, true);
    } finally {
      save.disabled = false;
    }
  }

  async function deleteItem(entry) {
    if (!confirm(`Delete "${entry.title}" for everyone who can see it?`)) return;
    try {
      await getData().ensureStored();
      await hideNewsItem(entry.id);
      say("News deleted.");
      await reload();
    } catch (error) {
      say(error.message, true);
    }
  }

  function itemControls(entry) {
    const row = adminEl("div", "admin-controls");
    row.append(
      adminButton("Edit", "admin-button", () => openItemForm(entry)),
      adminButton("Delete", "admin-button admin-button-danger", () => deleteItem(entry))
    );
    return row;
  }

  function attachItems(host, list) {
    if (module && !newsTagsAvailable) {
      host.append(adminEl("p", "admin-hint", "Subject news requires the database update for subject tags."));
      return;
    }
    const add = adminButton(module ? "Add " + itemName : "+ Add", "admin-button", event => {
      event.preventDefault();
      openItemForm(null);
    });
    host.append(add);
    list.before(itemForm);
  }

  function attachTopics(actionsHost, list) {
    actionsHost.append(adminButton("Add topic", "admin-button", () => openTopicForm(null)));
    list.before(topicForm);
  }

  return {
    attachItems, attachTopics, say, itemControls,
    topicMenu: topic => createAdminMenu(topic, topicControls(topic))
  };
}

// ---- The owner's admin list ----------------------------------------------

async function refreshAdmins(panel, say) {
  const list = panel.querySelector(".admin-list");
  const status = panel.querySelector(".admin-form-status");
  try {
    const admins = await listSiteAdmins();
    list.textContent = "";
    for (const row of admins) {
      const item = adminEl("li", "admin-row");
      item.append(adminEl("span", "admin-email", row.email));
      if (row.email === rxAccountEmail()) {
        item.append(adminEl("span", "admin-owner-tag", "Owner"));
      } else {
        item.append(
          adminButton("Remove", "admin-button admin-button-danger", async () => {
            if (!confirm(`Remove ${row.email} from the admins?`)) return;
            try {
              await removeSiteAdmin(row.email);
              await refreshAdmins(panel, say);
              say("Admin removed.");
            } catch (error) {
              say(error.message, true);
            }
          })
        );
      }
      list.append(item);
    }
    const count = panel.querySelector(".news-count");
    if (count) count.textContent = `${admins.length}`;
    if (status) status.textContent = "";
  } catch (error) {
    if (status) {
      status.textContent = error.message;
      status.classList.add("is-error");
    }
  }
}

function buildAdminsPanel(say) {
  const main = document.getElementById("main");
  if (!main) return;

  const panel = adminEl("section", "rx-panel news-panel admin-panel");
  panel.setAttribute("aria-labelledby", "admins-heading");
  const details = adminEl("details", "news-details");
  const summary = adminEl("summary", "news-summary");
  const heading = adminEl("h2", "", "Admins");
  heading.id = "admins-heading";
  const count = adminEl("span", "news-count");
  summary.append(heading, count);

  const hint = adminEl("p", "admin-hint", "Only these Google accounts can add, edit or delete news. The owner is always an admin and cannot be removed.");
  const list = adminEl("ul", "admin-list");

  const form = adminEl("form", "admin-add-form");
  const email = adminInput("email", "email", "name@gmail.com");
  email.required = true;
  email.setAttribute("aria-label", "New admin email");
  const add = adminEl("button", "primary-button", "Add admin");
  add.type = "submit";
  const status = adminEl("p", "admin-form-status");
  status.setAttribute("role", "status");
  form.append(email, add, status);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    add.disabled = true;
    status.textContent = "Saving...";
    status.classList.remove("is-error");
    try {
      const clean = await addSiteAdmin(email.value);
      email.value = "";
      await refreshAdmins(panel, say);
      say(`${clean} can now add and edit news.`);
    } catch (error) {
      status.textContent = error.message;
      status.classList.add("is-error");
    } finally {
      add.disabled = false;
    }
  });

  details.append(summary, hint, list, form);
  panel.append(details);
  main.append(panel);
  details.open = false;
  void refreshAdmins(panel, say);
}
