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

// Deleting a topic or a news entry takes a short hold: the button fills while
// the finger stays down and the action runs only when the fill completes. A
// stray tap in a row menu resets the fill and leaves the menu open, and a
// keyboard press still runs straight away because it cannot be a stray tap.
const HOLD_TO_CONFIRM_MS = 500;

function holdButton(label, action) {
  const button = adminEl("button", "admin-button admin-button-danger", label);
  button.type = "button";
  button.title = `Hold to ${label.toLowerCase()}`;
  let timer = null;

  function reset() {
    clearTimeout(timer);
    timer = null;
    button.classList.remove("holding");
  }

  function start() {
    if (timer) return;
    button.classList.add("holding");
    timer = setTimeout(() => {
      timer = null;
      button.classList.remove("holding");
      closeTopicMenus();
      action();
    }, HOLD_TO_CONFIRM_MS);
  }

  button.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    try { button.setPointerCapture(event.pointerId); } catch { /* A synthetic pointer has no capture. */ }
    start();
  });
  // Captured pointers still send moves after leaving the button.
  button.addEventListener("pointermove", event => {
    if (!timer) return;
    const { left, right, top, bottom } = button.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) reset();
  });
  for (const type of ["pointerup", "pointercancel", "pointerleave", "lostpointercapture", "cancelhold"]) {
    button.addEventListener(type, reset);
  }
  button.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (timer) return;
    reset();
    closeTopicMenus();
    action();
  });
  // The tap that ends a hold, and the tap that was too short, both arrive as a
  // click: keep it from closing the menu, so the row stays put and the fill can
  // simply be tried again.
  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
  });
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

// The edges the menu has to stay inside: the nearest ancestor that clips its
// children (the module card) and the window. Anything past them is cut off.
function menuRoom(host) {
  let floor = window.innerHeight;
  let ceiling = 0;
  for (let node = host.parentElement; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (style.overflowX === "visible" && style.overflowY === "visible") continue;
    const box = node.getBoundingClientRect();
    floor = Math.min(floor, box.bottom);
    ceiling = Math.max(ceiling, box.top);
  }
  return { floor, ceiling };
}

function closeTopicMenus(keep) {
  for (const menu of document.querySelectorAll(".topic-admin-menu")) {
    if (menu === keep) continue;
    menu.querySelector(".holding")?.dispatchEvent(new Event("cancelhold"));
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
    host.classList.remove("menu-up");
    menu.hidden = !opening;
    // The menu opens below its row unless there is less room there than it
    // needs. A row can sit at the end of its section or at the end of the
    // module card, and those edges cut the menu off, so it opens upward when
    // the room above is the larger one.
    if (opening) {
      const box = toggle.getBoundingClientRect();
      const room = menuRoom(host);
      if (room.floor - box.bottom < menu.offsetHeight + 12 && box.top - room.ceiling > room.floor - box.bottom) {
        host.classList.add("menu-up");
      }
      // The menu grows out of the dots that opened it: the scale origin sits on
      // the toggle's centre, on the edge the menu opens from, so it reads as
      // unfolding from the button rather than appearing beside the row.
      const panel = menu.getBoundingClientRect();
      const origin = Math.round(box.left + box.width / 2 - panel.left);
      menu.style.transformOrigin = `${origin}px ${host.classList.contains("menu-up") ? "100%" : "0"}`;
    }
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
  let topicFormHome = null;
  const topicForm = module ? buildTopicForm() : null;
  const itemForm = buildItemForm();

  function say(text, isError = false) {
    adminStatus.textContent = text;
    adminStatus.classList.toggle("is-error", isError);
    adminStatus.hidden = !text;
  }

  async function saveEntry(form, saveRecord, closeForm, message) {
    const save = form.querySelector("button[type=submit]");
    save.disabled = true;
    formSay(form, "Saving...");
    try {
      await getData().ensureStored();
      await saveRecord();
      closeForm();
      say(message);
      await reload();
    } catch (error) {
      if (form.hidden) say(error.message, true);
      else formSay(form, error.message, true);
    } finally {
      save.disabled = false;
    }
  }

  async function deleteEntry(prompt, remove, message) {
    if (!confirm(prompt)) return;
    try {
      await getData().ensureStored();
      await remove();
      say(message);
      await reload();
    } catch (error) {
      say(error.message, true);
    }
  }

  // ---- The topic form -------------------------------------------------------
  // Keep both sets of inputs mounted so switching sources preserves drafts.
  function selectSource(form, source) {
    for (const button of form.querySelectorAll("button[data-source]")) {
      button.setAttribute("aria-pressed", String(button.dataset.source === source));
    }
    for (const panel of form.querySelectorAll(".admin-source-panel")) {
      panel.hidden = panel.dataset.source !== source;
    }
  }

  let topicTarget = { subjectId: "", branch: null, kind: "lecture" };
  let editingTopic = null;

  function buildTopicForm() {
    const form = adminEl("form", "admin-form");
    const id = adminInput("id", "hidden");
    const title = adminInput("title", "text", "Thyroid, part 1");
    title.required = true;
    const note = adminInput("note", "text", "Surgery · lecture 1 · lecture slides");
    const sources = adminEl("div", "admin-sources");
    sources.setAttribute("role", "group");
    sources.setAttribute("aria-label", "Resource source");
    function sourcePanel(source, label, placeholder, lectureName, audioName) {
      const button = adminButton(label, "admin-button", () => selectSource(form, source));
      button.dataset.source = source;
      button.prepend(topicIcon(source));
      sources.append(button);
      const panel = adminEl("div", "admin-source-panel");
      panel.dataset.source = source;
      panel.append(
        adminField(label + " lecture link", adminInput(lectureName, "url", placeholder)),
        adminField(label + " audio link", adminInput(audioName, "url", placeholder))
      );
      return panel;
    }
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
      adminField("What's covered", note),
      sources,
      sourcePanel("telegram", "Telegram", "https://t.me/...", "telegramSheetUrl", "telegramUrl"),
      sourcePanel("drive", "Google Drive", "https://drive.google.com/...", "sheetUrl", "audioUrl"),
      adminEl("div", "admin-form-actions"),
      status
    );
    form.querySelector(".admin-form-actions").append(save, cancel);
    form.hidden = true;
    // Reveal the first invalid field before the browser tries to focus it.
    form.noValidate = true;
    form.addEventListener("submit", submitTopicForm);
    return form;
  }

  // `before` is the list of the section that opened the form, so it opens
  // where the topic will land. Editing keeps the topic's own section.
  function openTopicForm(topic, target, before) {
    editingTopic = topic ?? null;
    topicTarget = topic
      ? { subjectId: topic.subjectId, branch: topic.branch ?? null, kind: topic.kind }
      : target ?? topicTarget;
    topicForm.reset();
    topicForm.elements.id.value = topic?.id ?? "";
    topicForm.elements.title.value = topic?.title ?? "";
    topicForm.elements.note.value = topic?.note ?? "";
    topicForm.elements.sheetUrl.value = topic?.sheetUrl ?? "";
    topicForm.elements.audioUrl.value = topic?.audioUrl ?? "";
    topicForm.elements.telegramSheetUrl.value = topic?.telegramSheetUrl ?? "";
    topicForm.elements.telegramUrl.value = topic?.telegramUrl ?? "";
    const driveOnly = (topic?.sheetUrl || topic?.audioUrl) && !topic.telegramSheetUrl && !topic.telegramUrl;
    selectSource(topicForm, driveOnly ? "drive" : "telegram");
    (before ?? topicFormHome).before(topicForm);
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
    const invalid = form.querySelector("input:invalid");
    if (invalid) {
      const panel = invalid.closest(".admin-source-panel");
      if (panel) selectSource(form, panel.dataset.source);
      invalid.reportValidity();
      return;
    }
    const title = form.elements.title.value.trim();
    if (!title) {
      formSay(form, "A topic needs a title.", true);
      return;
    }
    if (!subjects.some(subject => subject.id === topicTarget.subjectId)) {
      formSay(form, "This section has no subject to file the topic under.", true);
      return;
    }
    // Everything the simple form does not ask about is kept from the topic
    // being edited, so an edit never drops its exam scope or extra links.
    const topic = {
      ...editingTopic,
      id: editingTopic?.id ?? newId(semester, "admin"),
      kind: topicTarget.kind,
      subjectId: topicTarget.subjectId,
      branch: topicTarget.branch ?? "",
      title,
      note: form.elements.note.value.trim(),
      sheetUrl: form.elements.sheetUrl.value.trim(),
      audioUrl: form.elements.audioUrl.value.trim(),
      telegramSheetUrl: form.elements.telegramSheetUrl.value.trim(),
      telegramUrl: form.elements.telegramUrl.value.trim(),
      position: editingTopic?.position ?? nextPosition(getData().topics)
    };

    await saveEntry(form, () => saveNewsTopic(topic, semester), closeTopicForm, "Topic saved.");
  }

  function deleteTopic(topic) {
    return deleteEntry(`Delete "${topic.title}" from the covered topics?`, () => hideNewsTopic(topic.id), "Topic deleted.");
  }

  function topicControls(topic, before) {
    const row = adminEl("div", "admin-controls");
    row.append(
      adminButton("Edit", "admin-button", () => openTopicForm(topic, null, before)),
      holdButton("Delete", () => deleteTopic(topic))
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

    await saveEntry(form, () => saveNewsItem(entry, semester), closeItemForm, "News saved.");
  }

  function deleteItem(entry) {
    return deleteEntry(`Delete "${entry.title}" for everyone who can see it?`, () => hideNewsItem(entry.id), "News deleted.");
  }

  function itemControls(entry) {
    const row = adminEl("div", "admin-controls");
    row.append(
      adminButton("Edit", "admin-button", () => openItemForm(entry)),
      holdButton("Delete", () => deleteItem(entry))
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

  // The panel mounts the form once; each section then asks for its own control.
  function attachTopics(home) {
    topicFormHome = home;
    home.before(topicForm);
  }

  function topicAdder(target, before) {
    return adminButton("Add topic", "admin-button coverage-add", () => openTopicForm(null, target, before));
  }

  return {
    attachItems, attachTopics, say, itemControls, topicAdder,
    // `before` is the row's own list, so editing opens the form where the topic sits.
    topicMenu: (topic, before) => createAdminMenu(topic, topicControls(topic, before))
  };
}

// ---- The owner's admin list ----------------------------------------------

// Null means the account may edit every semester.
function scopeLabel(semesters) {
  return semesters?.length ? "Semester " + semesters.join(", ") : "Every semester";
}

async function refreshAdmins(panel, say) {
  const list = panel.querySelector(".admin-list");
  const status = panel.querySelector(".admin-form-status");
  try {
    const admins = await listSiteAdmins();
    list.textContent = "";
    for (const row of admins) {
      const item = adminEl("li", "admin-row");
      item.append(adminEl("span", "admin-email", row.email));
      item.append(adminEl("span", "admin-scope", scopeLabel(row.semesters)));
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

  const hint = adminEl("p", "admin-hint", "Only these Google accounts can add, edit or delete news, and only in the semesters beside them. The owner is always an admin and cannot be removed.");
  const list = adminEl("ul", "admin-list");

  const form = adminEl("form", "admin-add-form");
  const email = adminInput("email", "email", "name@gmail.com");
  email.required = true;
  email.setAttribute("aria-label", "New admin email");
  const scope = adminEl("select");
  scope.setAttribute("aria-label", "Semesters the new admin may edit");
  scope.append(new Option("Every semester", ""));
  for (const code of websiteSemesters) scope.append(new Option("Semester " + code, code));
  scope.value = getSelectedSemester();
  const add = adminEl("button", "primary-button", "Add admin");
  add.type = "submit";
  const status = adminEl("p", "admin-form-status");
  status.setAttribute("role", "status");
  form.append(email, scope, add, status);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    add.disabled = true;
    status.textContent = "Saving...";
    status.classList.remove("is-error");
    try {
      const clean = await addSiteAdmin(email.value, scope.value ? [scope.value] : null);
      email.value = "";
      await refreshAdmins(panel, say);
      say(`${clean} can now add and edit news in ${scope.value ? "semester " + scope.value : "every semester"}.`);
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
