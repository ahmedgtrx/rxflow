whenSignedIn(() => {
  fillProfile();
  wireButtons();
  offerProgressImport();
  wirePushSettings();
});

function wirePushSettings() {
  const toggle = document.getElementById("profile-push");
  const push = window.RxPush;
  if (!push) return;

  const hints = {
    denied: "Allow notifications in your device settings.",
    "install-required": "Add RxFlow to your Home Screen and open it there.",
    unsupported: "This browser does not support notifications.",
    unconfigured: "Notifications are currently unavailable."
  };

  async function update(action, userInitiated = false) {
    const previous = userInitiated ? !toggle.checked : toggle.checked;
    const focused = document.activeElement === toggle;
    toggle.disabled = true;
    let hint;
    try {
      const { status } = await action();
      toggle.checked = status === "enabled";
      hint = hints[status];
    } catch {
      toggle.checked = previous;
      hint = "Could not update notifications. Try again.";
    }
    toggle.disabled = false;
    toggle.title = hint || "";
    if (focused && document.activeElement === document.body) toggle.focus();
    if (userInitiated && hint) {
      toggle.setCustomValidity(hint);
      toggle.reportValidity();
      toggle.setCustomValidity("");
    }
  }

  // Safari requires the permission request to start directly from the tap.
  toggle.onchange = () => update(toggle.checked ? push.enable : push.disable, true);
  update(push.getState);
}

function fillProfile() {
  const photo = document.getElementById("profile-photo");
  const name = document.getElementById("profile-name");
  const semester = document.getElementById("profile-semester");
  showProfilePhoto(photo, rxProfile?.avatar_url);
  // Painted once, when the answer is known: the heading never shows a name it
  // would have to take back.
  name.textContent = rxProfile?.full_name || rxSession.user.email || "Your profile";
  name.removeAttribute("aria-busy");
  semester.textContent = `Semester ${rxProfile.semester ?? "not selected"}`;
}

// The circle always shows something: the photo once it has actually loaded,
// otherwise the person icon that is already in the markup. A photo that fails
// leaves the icon, never an empty box.
function showProfilePhoto(photo, url) {
  if (!photo) return;
  photo.hidden = true;
  const box = photo.closest(".profile-avatar");
  photo.onload = () => {
    photo.hidden = false;
    box?.classList.add("has-photo");
  };
  photo.onerror = () => {
    photo.hidden = true;
    photo.removeAttribute("src");
    box?.classList.remove("has-photo");
  };
  if (!url) {
    photo.removeAttribute("src");
    box?.classList.remove("has-photo");
    return;
  }
  // Google's photo host answers 403 to requests that carry a referrer.
  photo.referrerPolicy = "no-referrer";
  photo.src = url;
}

function wireButtons() {
  const dialog = document.getElementById("semester-dialog");
  const select = document.getElementById("semester-change");
  const save = document.getElementById("semester-save");
  const error = document.getElementById("semester-error");
  document.getElementById("change-semester").onclick = () => {
    populateSemesterSelect(select, rxProfile.semester ?? getSelectedSemester());
    error.textContent = "";
    dialog.showModal();
  };
  dialog.oncancel = event => { if (save.disabled) event.preventDefault(); };
  save.onclick = async () => {
    const cancel = dialog.querySelector("[value=cancel]");
    cancel.disabled = save.disabled = select.disabled = true;
    if (await setSemester(select.value)) {
      dialog.close();
      location.assign(dashboardUrl());
    } else {
      cancel.disabled = save.disabled = select.disabled = false;
      error.textContent = "Your semester could not be saved. Please try again.";
    }
  };
  document.getElementById("sign-out").onclick = signOutNow;
  document.getElementById("check-updates").onclick = checkForUpdates;
  document.getElementById("profile-night").onchange = event => setNightMode(event.target.checked);
}

async function checkForUpdates(event) {
  const button = event.currentTarget;
  const status = document.getElementById("update-status");
  button.disabled = true;
  status.textContent = "Checking for updates…";
  try {
    // Avoid replacing a working screen with an offline error.
    const response = await fetch(location.href, { cache: "no-cache", signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error("Profile unavailable");
    location.reload();
  } catch {
    status.textContent = "Could not reach RxFlow. Check your connection and try again.";
    button.disabled = false;
  }
}

// Older releases used browser-wide keys with no owner. Only claim them on
// explicit confirmation. Keep the snapshot intact if any operation fails.
function offerProgressImport() {
  const button = document.getElementById("import-progress");
  const status = document.getElementById("profile-status");
  let keys;
  try {
    keys = Object.keys(localStorage).filter(key =>
      /^(rxflow-lectures|completed-(assignments|news)-\d{3}|rxflow-mcq-answers:.+)$/.test(key));
    if (!keys.length) return;
    const owner = localStorage.getItem("rxflow-import-owner");
    if (owner && owner !== rxSession.user.id) return;
  } catch { return; }
  button.hidden = false;
  button.onclick = async () => {
    if (!confirm("Only continue if all older progress and quiz answers on this browser belong to you. Import them into " + rxSession.user.email + "?")) return;
    button.disabled = true;
    try {
      const userId = rxSession.user.id;
      const owner = localStorage.getItem("rxflow-import-owner");
      if (owner && owner !== userId) throw new Error("Already claimed");
      localStorage.setItem("rxflow-import-owner", userId);
      const snapshot = keys.map(key => [key, localStorage.getItem(key)]);
      for (const [key, raw] of snapshot) {
        if (!raw) continue;
        const values = JSON.parse(raw);
        if (key.startsWith("rxflow-mcq-answers:")) {
          const target = accountKey(key);
          localStorage.setItem(target, JSON.stringify({ ...values, ...JSON.parse(localStorage.getItem(target) || "{}") }));
          continue;
        }
        const kind = key === "rxflow-lectures" ? "lecture" : key.includes("assignments") ? "assignment" : "news";
        const column = kind + "_id";
        // Older standalone topic IDs shared the lecture cache. Translate
        // those known to the static bulletins before writing any lecture rows.
        if (kind === "lecture") {
          const semesters = new Set(values.map(id => id.split("-")[0]));
          for (const semester of semesters) {
            if (!isSupportedSemester(semester)) throw new Error("Unknown legacy entry");
            const bulletin = await loadSemesterData(semester, "news", "newsDataBySemester", "News");
            const standalone = new Set(bulletin.topics.filter(t => t.lectureId === t.id).map(t => t.id));
            const topics = values.filter(id => standalone.has(id));
            if (!topics.length) continue;
            const { error } = await supabaseClient.from("topic_progress").upsert(
              topics.map(id => ({ user_id: userId, topic_id: id, semester })),
              { onConflict: "user_id,topic_id", ignoreDuplicates: true });
            if (error) throw error;
            for (const id of topics) values.splice(values.indexOf(id), 1);
          }
        }
        const rows = values.map(id => {
          const semester = kind === "lecture" ? id.split("-")[0] : key.slice(-3);
          if (!id || !isSupportedSemester(semester)) throw new Error("Unknown legacy entry");
          return { user_id: userId, [column]: id, semester };
        });
        if (!rows.length) continue;
        const { error } = await supabaseClient.from(kind + "_progress")
          .upsert(rows, { onConflict: "user_id," + column, ignoreDuplicates: true });
        if (error) throw error;
      }
      const { error } = await supabaseClient.from("profiles")
        .update({ migrated_at: new Date().toISOString() }).eq("id", userId).select("id").single();
      if (error) throw error;
      for (const [key, value] of snapshot) {
        if (localStorage.getItem(key) === value) localStorage.removeItem(key);
      }
      button.hidden = true;
      status.textContent = "Earlier progress imported.";
    } catch {
      button.disabled = false;
      status.textContent = "Import incomplete. Your earlier data is still available. Try again.";
    }
  };
}
