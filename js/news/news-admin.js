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

// A <details> clips its open content through ::details-content. That box is a
// pseudo-element, so the walk below cannot see it, and a module card is a
// <details>: without this the last row of a card opened its menu past the
// card's bottom edge and the card cut the menu off. The pseudo box is the
// details element's own content box.
function detailsContentRoom(node) {
  if (node.tagName !== "DETAILS") return null;
  const content = getComputedStyle(node, "::details-content");
  if (content.overflowX === "visible" && content.overflowY === "visible") return null;
  const style = getComputedStyle(node);
  const box = node.getBoundingClientRect();
  return {
    top: box.top + parseFloat(style.borderTopWidth) + parseFloat(style.paddingTop),
    bottom: box.bottom - parseFloat(style.borderBottomWidth) - parseFloat(style.paddingBottom)
  };
}

// The edges the menu has to stay inside: the nearest ancestor that clips its
// children (the module card) and the window. Anything past them is cut off.
function menuRoom(host) {
  let floor = window.innerHeight;
  let ceiling = 0;
  for (let node = host.parentElement; node; node = node.parentElement) {
    const content = detailsContentRoom(node);
    if (content) {
      floor = Math.min(floor, content.bottom);
      ceiling = Math.max(ceiling, content.top);
    }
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
  toggle.setAttribute("aria-label", "Options for " + entry.title);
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
  // The boxes are the slots. A link that fits none of them is held here and
  // written back untouched. These live above the form build: buildTopicForm()
  // runs on the next line and videoFields() fills videoRows while it runs.
  let editingSlots = {};
  let editingExtras = [];
  let videoRows = null;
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
  let topicTarget = { subjectId: "", branch: null, kind: "lecture" };
  let editingTopic = null;

  function createForm(name, placeholder, onSubmit) {
    const form = adminEl("form", "admin-form");
    const title = adminInput("title", "text", placeholder);
    title.required = true;
    form.hidden = true;
    form.append(
      adminInput("id", "hidden"),
      adminEl("h3", "admin-form-title", "New " + name),
      adminField("Title", title)
    );
    form.addEventListener("submit", onSubmit);
    return form;
  }

  function appendActions(form, label, close) {
    const actions = adminEl("div", "admin-form-actions");
    const save = adminEl("button", "primary-button", label);
    save.type = "submit";
    actions.append(save, adminButton("Cancel", "admin-button", close));
    const status = adminEl("p", "admin-form-status");
    status.setAttribute("role", "status");
    form.append(actions, status);
  }

  function populateForm(form, entry, fields) {
    form.reset();
    for (const name of ["id", "title", ...fields]) {
      form.elements[name].value = entry?.[name] ?? "";
    }
  }

  function showForm(form, name, entry) {
    form.querySelector(".admin-form-title").textContent = (entry ? "Edit " : "New ") + name;
    formSay(form, "");
    form.hidden = false;
    say("");
    form.elements.title.focus();
    form.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function selectStatus(form, status) {
    form.elements.status.value = status;
    for (const button of form.querySelectorAll("[data-status]")) {
      button.setAttribute("aria-pressed", String(button.dataset.status === status));
    }
    form.elements.lectureDate.closest("label").hidden = status !== "upcoming";
    form.elements.lectureDate.disabled = status !== "upcoming";
  }

  // ---- Topic links ----------------------------------------------------------
  // YouTube and SharePoint are single optional boxes. Drive and Telegram are a
  // switch: whichever is lit shows that source's lecture link and audio link,
  // which is the shape the form had before links had a type.
  function selectSource(form, source) {
    for (const button of form.querySelectorAll("button[data-source]")) {
      button.setAttribute("aria-pressed", String(button.dataset.source === source));
    }
    for (const panel of form.querySelectorAll(".admin-source-panel")) {
      panel.hidden = panel.dataset.source !== source;
    }
  }

  function linkField(name, label, placeholder) {
    const input = adminInput(name, "text", placeholder);
    input.inputMode = "url";
    return adminField(label, input);
  }

  // Where a pasted address belongs. A link dropped into the wrong box moves to
  // the box that owns its host instead of sitting there and failing on save.
  const LINK_PASTE_TARGETS = {
    sharepoint: { field: "sharepointUrl", source: "" },
    drive: { field: "driveLectureUrl", source: "drive" },
    telegram: { field: "telegramLectureUrl", source: "telegram" }
  };

  // An icon-led box: the platform's mark sits in the field and the address goes
  // beside it, with no label word above. The mark is grey until the address in
  // the box is one its type accepts, then it takes its colour, so a filled box
  // reads at a glance.
  function linkBox({ name, icon, kind, placeholder, label }) {
    const box = adminEl("div", "admin-link-box");
    const input = adminInput(name, "text", placeholder);
    input.inputMode = "url";
    // The label word is gone from the form, so the box keeps it for a reader.
    input.setAttribute("aria-label", label);
    box.dataset.kind = kind;
    box.dataset.valid = "false";
    input.addEventListener("input", () => {
      const raw = input.value.trim();
      const valid = kind === "note" ? Boolean(raw) : Boolean(raw) && !canonicalTopicLink(kind, raw).error;
      box.dataset.valid = String(valid);
    });
    input.addEventListener("paste", event => movePastedLink(event, box, input));
    box.append(topicIcon(icon), input);
    return box;
  }

  // A pasted address lands in the box that owns it. Nothing already typed is
  // lost: an address the paste displaces comes back to the box it was pasted
  // into, and when both boxes are busy the paste is left where it fell.
  function movePastedLink(event, box, input) {
    const text = event.clipboardData?.getData("text") ?? "";
    const kind = topicLinkKindOfUrl(text);
    const form = box.closest("form");
    if (!kind || !form) return;
    // A video joins the list rather than replacing one: the first free row, or
    // a new row under the last.
    if (kind === "youtube") {
      if (input.name === "youtubeUrl") return;
      event.preventDefault();
      const row = fillVideoRow(text.trim());
      row?.querySelector("input")?.dispatchEvent(new Event("input"));
      return;
    }
    const target = LINK_PASTE_TARGETS[kind];
    const field = target && form.elements[target.field];
    if (!field || field === input) return;
    const here = input.value.trim();
    const there = field.value.trim();
    if (here && there) return;
    event.preventDefault();
    field.value = text.trim();
    input.value = there || here;
    if (target.source) selectSource(form, target.source);
    field.dispatchEvent(new Event("input"));
    input.dispatchEvent(new Event("input"));
  }

  // A topic can carry several videos, so the YouTube box is a list: one row
  // per video, added and removed by hand, in the order the row will show them.
  function videoRow(url = "") {
    const row = adminEl("div", "admin-video-row");
    const box = linkBox({
      name: "youtubeUrl", icon: "youtube", kind: "youtube", label: "YouTube link",
      placeholder: "youtube.com/watch?v=..."
    });
    box.querySelector("input").value = url;
    const remove = adminButton("Remove", "admin-button admin-video-remove", () => {
      const rows = row.parentElement;
      row.remove();
      if (rows && !rows.querySelector(".admin-video-row")) rows.append(videoRow(""));
    });
    remove.setAttribute("aria-label", "Remove this video");
    row.append(box, remove);
    return row;
  }

  // Puts an address in the first row that is empty, or in a new row when they
  // are all taken, which is what a pasted video link should do.
  function fillVideoRow(url) {
    if (!videoRows) return null;
    let row = Array.from(videoRows.querySelectorAll(".admin-video-row"))
      .find(candidate => !candidate.querySelector("input").value.trim());
    if (!row) {
      row = videoRow("");
      videoRows.append(row);
    }
    const input = row.querySelector("input");
    input.value = url;
    return row;
  }

  function videoFields() {
    const box = adminEl("div", "admin-video-fields");
    const rows = adminEl("div", "admin-video-rows");
    // The label word is gone from the form; the list keeps a name for a reader.
    rows.setAttribute("role", "group");
    rows.setAttribute("aria-label", "YouTube links");
    rows.append(videoRow(""));
    const add = adminButton("Add another video", "admin-button admin-video-add", () => {
      const row = videoRow("");
      rows.append(row);
      row.querySelector("input")?.focus();
    });
    box.append(rows, add);
    videoRows = rows;
    return box;
  }

  function linkFields() {
    const box = adminEl("div", "admin-links");
    const sources = adminEl("div", "admin-sources");
    sources.setAttribute("role", "group");
    sources.setAttribute("aria-label", "Link source");
    for (const [source, label] of [["drive", "Google Drive"], ["telegram", "Telegram"]]) {
      const button = adminButton(label, "admin-button", () => selectSource(box.closest("form"), source));
      button.dataset.source = source;
      button.prepend(topicIcon(source));
      sources.append(button);
    }
    const panel = (source, prefix) => {
      const node = adminEl("div", "admin-source-panel");
      node.dataset.source = source;
      node.append(
        linkField(source + "LectureUrl", prefix + " lecture link", "https://..."),
        linkField(source + "AudioUrl", prefix + " audio link", "https://...")
      );
      return node;
    };
    box.append(
      videoFields(),
      linkBox({
        name: "sharepointUrl", icon: "sharepoint", kind: "sharepoint", label: "SharePoint link",
        placeholder: "youruniversity.sharepoint.com/..."
      }),
      sources,
      panel("drive", "Google Drive"),
      panel("telegram", "Telegram")
    );
    return box;
  }

  function fillLinkFields(form, topic) {
    const { slots, extras } = topicLinkSlots(topic);
    editingSlots = slots;
    editingExtras = extras;
    for (const [name, key] of [["sharepointUrl", "sharepoint"],
      ["driveLectureUrl", "driveLecture"], ["driveAudioUrl", "driveAudio"],
      ["telegramLectureUrl", "telegramLecture"], ["telegramAudioUrl", "telegramAudio"]]) {
      form.elements[name].value = slots[key]?.url ?? "";
    }
    const videos = slots.youtube ?? [];
    if (videoRows) {
      videoRows.replaceChildren(...(videos.length ? videos.map(link => videoRow(link.url)) : [videoRow("")]));
    }
    // The marks are set from an input event, which filling a value by hand does
    // not raise, so a stored link colours its box the moment the form opens.
    for (const input of form.querySelectorAll(".admin-link-box input")) input.dispatchEvent(new Event("input"));
    selectSource(form, slots.driveLecture || slots.driveAudio ? "drive" : "telegram");
  }

  // Reads the boxes back. An empty box is a box not used. The word a link had
  // is kept when its address did not change, so "Slides" stays "Slides".
  function readLinkFields(form) {
    const slots = {};
    let failure = null;
    const read = (key, kind, field, audio) => {
      const raw = form.elements[field].value.trim();
      if (!raw) return;
      const previous = editingSlots[key];
      const label = audio ? "Audio" : previous?.url === raw ? previous.label ?? "" : "";
      const result = canonicalTopicLink(kind, raw, label);
      if (result.error) {
        failure ??= { error: result.error, field };
        return;
      }
      slots[key] = result;
    };
    // Every video row is read in order. An empty row is a row not used, and the
    // word a video had is kept while its address stays the same.
    const videos = [];
    for (const row of videoRows?.querySelectorAll(".admin-video-row") ?? []) {
      const input = row.querySelector("input");
      const raw = input.value.trim();
      if (!raw) continue;
      const result = canonicalTopicLink("youtube", raw, "");
      if (result.error) {
        failure ??= { error: result.error, field: "youtubeUrl", element: input };
        continue;
      }
      const kept = (editingSlots.youtube ?? []).find(link => link.url === result.url);
      const link = kept?.label ? { ...result, label: kept.label } : result;
      if (!videos.some(entry => entry.url === link.url)) videos.push(link);
    }
    slots.youtube = videos;
    read("sharepoint", "sharepoint", "sharepointUrl", false);
    read("driveLecture", "drive", "driveLectureUrl", false);
    read("driveAudio", "drive", "driveAudioUrl", true);
    read("telegramLecture", "telegram", "telegramLectureUrl", false);
    read("telegramAudio", "telegram", "telegramAudioUrl", true);
    if (failure) return failure;
    return { links: topicLinksFromSlots(slots, editingExtras) };
  }

  function buildTopicForm() {
    const form = createForm("topic", "Thyroid, part 1", submitTopicForm);
    const choices = adminEl("div", "admin-sources");
    choices.setAttribute("role", "group");
    choices.setAttribute("aria-label", "Topic status");
    for (const [status, label] of [["covered", "New Topic"], ["upcoming", "Next Lecture"]]) {
      const button = adminButton(label, "admin-button", () => selectStatus(form, status));
      button.dataset.status = status;
      button.disabled = status === "upcoming" && !topicStatusAvailable;
      choices.append(button);
    }
    form.querySelector("h3").after(adminInput("status", "hidden"), choices,
      adminField("Lecture date (optional)", adminInput("lectureDate", "date")));
    form.append(
      linkBox({
        name: "note", icon: "note", kind: "note", label: "Note",
        placeholder: "Surgery · lecture 1 · lecture slides"
      }),
      adminEl("span", "admin-field-label", "Links"),
      linkFields()
    );
    appendActions(form, "Save topic", closeTopicForm);
    // Reveal the first invalid field before the browser tries to focus it.
    form.noValidate = true;
    return form;
  }

  // `before` is the list of the section that opened the form, so it opens
  // where the topic will land. Editing keeps the topic's own section.
  function openTopicForm(topic, target, before) {
    editingTopic = topic ?? null;
    topicTarget = topic
      ? { subjectId: topic.subjectId, branch: topic.branch ?? null, kind: topic.kind }
      : target ?? topicTarget;
    populateForm(topicForm, topic, ["lectureDate", "note"]);
    fillLinkFields(topicForm, topic);
    selectStatus(topicForm, topic?.status ?? "covered");
    (before ?? topicFormHome).before(topicForm);
    showForm(topicForm, "topic", topic);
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
    const links = readLinkFields(form);
    if (links.error) {
      formSay(form, links.error, true);
      (links.element ?? form.elements[links.field])?.focus();
      return;
    }
    // Everything the simple form does not ask about is kept from the topic
    // being edited, so an edit never drops its exam scope.
    const topic = {
      ...editingTopic,
      id: editingTopic?.id ?? newId(semester, "admin"),
      kind: topicTarget.kind,
      status: form.elements.status.value,
      lectureDate: form.elements.lectureDate.value,
      subjectId: topicTarget.subjectId,
      branch: topicTarget.branch ?? "",
      title,
      note: form.elements.note.value.trim(),
      // The typed list is the source now. The four older columns are written
      // from it on save, so a removed link is not put back by them.
      links: links.links,
      sheetUrl: "",
      sheetLabel: "",
      audioUrl: "",
      telegramSheetUrl: "",
      telegramUrl: "",
      position: editingTopic?.position ?? nextPosition(getData().topics)
    };

    await saveEntry(form, () => saveNewsTopic(topic, semester), closeTopicForm, "Topic saved.");
  }

  function deleteTopic(topic) {
    return deleteEntry(`Delete "${topic.title}" from the topic list?`, () => hideNewsTopic(topic.id), "Topic deleted.");
  }

  function topicControls(topic, before, startOrder) {
    const row = adminEl("div", "admin-controls");
    if (topic.status === "upcoming") {
      row.append(adminButton("Mark as covered", "admin-button", async event => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
          await getData().ensureStored();
          await markTopicCovered(topic.id, semester);
          if (editingTopic?.id === topic.id) closeTopicForm();
          say("Marked as covered.");
          await reload();
        } catch (error) {
          say(error.message, true);
        } finally {
          button.disabled = false;
        }
      }));
    }
    row.append(
      adminButton("Edit", "admin-button", () => openTopicForm(topic, null, before)),
      adminButton("Delete", "admin-button admin-button-danger", () => deleteTopic(topic))
    );
    if (startOrder) row.append(adminButton("Reorder", "admin-button", startOrder));
    return row;
  }

  // ---- The subject news form ------------------------------------------------

  function buildItemForm() {
    const form = createForm("news entry", "Department books are on the Drive", submitItemForm);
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
    form.append(
      ...(module ? [choices] : []),
      adminEl("p", "admin-shared"),
      adminField("Body", body),
      adminField("Link label", linkLabel),
      adminField("Link URL", linkUrl)
    );
    appendActions(form, "Save news", closeItemForm);
    return form;
  }

  function openItemForm(entry) {
    populateForm(itemForm, entry, ["body", "linkLabel", "linkUrl"]);
    const tags = entry?.subjectIds ?? [];
    for (const box of itemForm.querySelectorAll("[name=subjectIds]")) {
      box.checked = entry ? tags.includes(box.value) : subjects.length === 1;
    }
    // Editing a shared post must keep the recipients in other modules.
    otherSubjects = tags.filter(id => !subjects.some(subject => subject.id === id));
    const hint = itemForm.querySelector(".admin-shared");
    hint.hidden = !otherSubjects.length;
    hint.textContent = "This announcement also appears in other modules. Changes apply everywhere.";
    itemForm.dataset.position = String(entry?.position ?? "");
    showForm(itemForm, itemName, entry);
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
    topicMenu: (topic, before, startOrder) => createAdminMenu(topic, topicControls(topic, before, startOrder))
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
