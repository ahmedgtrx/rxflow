const websiteSemesters = [
  "101", "102", "201", "202", "301",
  "302", "401", "402", "501", "502"
];

const defaultSemester = "402";

function isSupportedSemester(semester) {
  return websiteSemesters.includes(semester);
}

function getSelectedSemester() {
  const params = new URLSearchParams(location.search);
  const lectureId = params.get("id") ?? params.get("from");
  const requestedSemester = params.get("semester") ?? lectureId?.split("-")[0];
  if (isSupportedSemester(requestedSemester)) return requestedSemester;

  const accountSemester = rxProfile?.semester;
  if (isSupportedSemester(accountSemester)) return accountSemester;
  return defaultSemester;
}

function populateSemesterSelect(select, semester) {
  select.replaceChildren(...websiteSemesters.map(value => new Option(value, value)));
  select.value = semester;
}

function setNavigationSemester(semester) {
  document.documentElement.dataset.semester = semester;
  const select = document.getElementById("header-semester");
  if (select) select.value = semester;
  for (const link of document.querySelectorAll(".page-navigation a")) {
    const page = link.getAttribute("href").split("?")[0];
    link.href = `${page}?semester=${semester}`;
  }
  const brand = document.querySelector(".app-brand");
  if (brand) brand.href = `index.html?semester=${semester}#landing`;
}

const navigationIcons = {
  "library.html": {
    label: "Library",
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h4v16H4z"/><path d="M10 4h4v16h-4z"/><path d="M15.4 5.2 19 4.1l2.6 15.7-3.6 1.1z"/></svg>'
  },
  "home.html": {
    label: "Schedule",
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 14h2m4 0h2m-8 3h2"/></svg>'
  },
  "news.html": {
    label: "Updates",
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 5-2 6-2 8h16c0-2-2-3-2-8ZM10 20a2.5 2.5 0 0 0 4 0"/></svg>'
  },
  "profile.html": {
    label: "Profile",
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg>'
  }
};

const themeIcons = {
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M19.6 15A8.5 8.5 0 0 1 9 4.4 8.5 8.5 0 1 0 19.6 15Z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>'
};
const moduleViewIcons = {
  progress: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.3 12.2l2.7 2.7 4.7-5.2"/></svg>',
  lectures: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 5.5C5 4 8.5 4 12 6c3.5-2 7-2 10-.5v13C19 17 15.5 17 12 19c-3.5-2-7-2-10-.5v-13z"/><path d="M12 6v13"/></svg>',
  infographics: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="2" y="3.5" width="20" height="17" rx="3.5"/>
    <circle cx="8" cy="9" r="2" fill="currentColor" stroke="none"/>
    <path d="m3 17 4-4 3 3 6-6 6 6v1a3.5 3.5 0 0 1-3.5 3.5h-13A3.5 3.5 0 0 1 2 17Z" fill="currentColor" fill-opacity=".16" stroke="none"/>
    <path d="m2.5 17.5 4.5-4.5 3 3m-2 2 8-8 6 6"/>
  </svg>`,
  examPractice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4.5l5 5L8 21H3v-5L14.5 4.5z"/><path d="M12.5 6.5l5 5"/></svg>'
};

function renderModuleViewSwitch(container, { semester, moduleId, active }) {
  const query = new URLSearchParams({ semester, module: moduleId });
  const views = [
    { key: "lectures", label: "Lectures", href: `library.html?${query}`, svg: moduleViewIcons.lectures },
    { key: "exam-practice", label: "Exam practice", href: `exam-practice.html?${query}`, svg: moduleViewIcons.examPractice }
  ];
  container.replaceChildren();
  for (const view of views) {
    const link = document.createElement("a");
    link.className = "segment-button" + (view.key === active ? " active" : "");
    link.href = view.href;
    link.setAttribute("aria-label", view.label);
    link.title = view.label;
    if (view.key === active) link.setAttribute("aria-current", "page");
    link.innerHTML = view.svg;
    link.append(document.createTextNode(view.label));
    container.append(link);
  }
}
function setNightMode(enabled) {
  document.documentElement.dataset.theme = enabled ? "night" : "paper";
  const button = document.getElementById("night-toggle");
  if (button) {
    button.setAttribute("aria-pressed", String(enabled));
    button.setAttribute("aria-label", enabled ? "Switch to day mode" : "Switch to night mode");
    button.innerHTML = enabled ? themeIcons.sun : themeIcons.moon;
  }
  const preference = document.getElementById("profile-night");
  if (preference) preference.checked = enabled;
  try {
    localStorage.setItem("rxflow-night-mode", JSON.stringify(enabled));
  } catch {
    // Theme still applies when storage is unavailable.
  }
}

// Render once as the main element opens. Only static, trusted markup belongs here.
function renderShell(page) {
  const navLinks = Object.entries(navigationIcons).map(([href, icon]) => {
    const active = href === page + ".html";
    return `<a class="navigation-link${active ? " active" : ""}" href="${href}" aria-label="${icon.label}"${active ? ' aria-current="page"' : ""}>${icon.svg}</a>`;
  }).join("");
  document.getElementById("main").insertAdjacentHTML("beforebegin", `<a class="skip-link" href="#main">Skip to content</a>
    <header class="app-header">
      <div class="header-inner">
        <a class="app-brand" href="index.html" aria-label="RxFlow landing page">RxFlow</a>
        <nav class="page-navigation" aria-label="Main navigation">${navLinks}</nav>
        <div class="header-actions">
          <div class="header-search" role="search">
            <label class="sr-only" for="header-search-input">Search lectures, topics and MCQs</label>
            <span id="search-status" class="sr-only" role="status"></span>
            <input disabled id="header-search-input" type="search" name="q" autocomplete="off" spellcheck="false"
                   placeholder="Search lectures, topics, MCQs" aria-controls="search-results" aria-expanded="false">
            <div id="search-results" class="search-results" role="region" aria-label="Search results" hidden></div>
          </div>
          <div class="header-semester">
            <label for="header-semester">Semester</label>
            <select id="header-semester" class="semester-select" aria-label="Semester"></select>
          </div>
          <button type="button" id="night-toggle" class="night-toggle" aria-pressed="false" aria-label="Switch to night mode">${themeIcons.moon}</button>
        </div>
      </div>
    </header>`);
  if (new URLSearchParams(location.search).has("embed")) document.body.classList.add("embedded");
  const toggle = document.getElementById("night-toggle");
  toggle.addEventListener("click", () => setNightMode(toggle.getAttribute("aria-pressed") !== "true"));
  let loadingTimer;
  for (const link of document.querySelectorAll(".page-navigation a")) {
    link.addEventListener("click", event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      clearTimeout(loadingTimer);
      loadingTimer = setTimeout(() => {
        document.documentElement.dataset.navigationLoading = "";
      }, 300);
      document.getElementById("main")?.setAttribute("aria-busy", "true");
    });
  }
  window.addEventListener("pagehide", () => clearTimeout(loadingTimer));
  window.addEventListener("pageshow", () => {
    delete document.documentElement.dataset.navigationLoading;
    document.getElementById("main")?.removeAttribute("aria-busy");
  });
  let night = false;
  try { night = localStorage.getItem("rxflow-night-mode") === "true"; } catch {}
  setNightMode(night);
}

// Reuse the last known counts without fetching the entire bulletin on every page.
let pendingUpdates = {};
function showUpdatesBadge(kind, count) {
  const link = document.querySelector('.page-navigation a[href^="news.html"]');
  if (!link || !rxSession) return;
  const key = `rxflow:${rxSession.user.id}:${getSelectedSemester()}:updates`;
  if (kind) {
    pendingUpdates[kind] = count;
    try { sessionStorage.setItem(key, JSON.stringify(pendingUpdates)); } catch {}
  } else {
    try { pendingUpdates = JSON.parse(sessionStorage.getItem(key)) || {}; } catch {}
  }
  const total = (pendingUpdates.news || 0) + (pendingUpdates.assignments || 0);
  link.classList.toggle("has-updates", total > 0);
  link.title = total ? `${total} pending updates` : "Updates";
}

function showNavigationPhoto(url) {
  const link = document.querySelector('.page-navigation a[href^="profile.html"]');
  const photo = link.querySelector("img") ?? new Image();
  if (!photo.parentElement) {
    photo.className = "nav-avatar";
    photo.alt = "";
    photo.hidden = true;
    link.append(photo);
  }
  for (const image of [photo, document.getElementById("profile-photo")]) {
    if (!image || image.getAttribute("src") === (url || null)) continue;
    image.hidden = true;
    if (!url) {
      image.removeAttribute("src");
      continue;
    }
    image.referrerPolicy = "no-referrer";
    image.onload = () => { image.hidden = false; };
    image.onerror = () => { image.hidden = true; };
    image.src = url;
  }
}

function initializeNavigation() {
  const select = document.getElementById("header-semester");
  if (!select) return;
  populateSemesterSelect(select, getSelectedSemester());
  setNavigationSemester(getSelectedSemester());
  showUpdatesBadge();
  showNavigationPhoto(rxProfile.avatar_url);
  // Remember the layout only. The live owner check still gates interaction.
  const pickerKey = `rxflow:${rxSession.user.id}:semester-picker`;
  select.disabled = true;
  try {
    if (sessionStorage.getItem(pickerKey)) document.documentElement.dataset.semesterOwner = "";
  } catch {}
  rxOwnerReady.then(owner => {
    document.documentElement.toggleAttribute("data-semester-owner", owner);
    select.disabled = !owner;
    try {
      if (owner) sessionStorage.setItem(pickerKey, "1");
      else sessionStorage.removeItem(pickerKey);
    } catch {}
  });
  select.addEventListener("change", async () => {
    select.disabled = true;
    if (await setSemester(select.value)) {
      const page = document.body.classList.contains("profile-app") ? "profile" : "library";
      location.assign(page + ".html?semester=" + select.value);
    } else {
      select.value = document.documentElement.dataset.semester;
      select.disabled = false;
      alert("Your semester could not be saved. Please try again.");
    }
  });
}

if (document.currentScript?.dataset.page) renderShell(document.currentScript.dataset.page);
