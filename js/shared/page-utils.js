// Short-lived, per-tab snapshots. Reload always requests a fresh copy.
function semesterCache(semester, resource) {
  const key = `rxflow:${rxSession.user.id}:${semester}:preview:${resource}`;
  return {
    hasSnapshot() {
      try {
        return performance.getEntriesByType("navigation")[0]?.type !== "reload" &&
          sessionStorage.getItem(key) !== null;
      } catch { return false; }
    },
    read() {
      try {
        if (performance.getEntriesByType("navigation")[0]?.type === "reload") return null;
        const entry = JSON.parse(sessionStorage.getItem(key));
        if (entry?.release === rxRelease && entry.expires > Date.now()) return entry.data;
      } catch { /* Storage is optional. */ }
      return null;
    },
    save(data) {
      try {
        const expires = Date.now() + 5 * 60 * 1000;
        sessionStorage.setItem(key, JSON.stringify({ release: rxRelease, expires, data }));
      } catch { /* Continue with the live data when storage is full or disabled. */ }
    }
  };
}

// Start the first content download while the page module is still loading.
// Leave snapshot validation and script execution to the normal loader.
const initialResource = globalThis.document?.currentScript?.dataset?.preload;
if (initialResource === "schedule" || initialResource === "catalog") {
  whenSignedIn(() => {
    const semester = getSelectedSemester();
    if (semesterCache(semester, initialResource).hasSnapshot()) return;
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "script";
    link.href = `content/${semester}/${initialResource}.js`;
    document.head.append(link);
  });
}

function showSkeleton(container, label) {
  const placeholder = document.createElement("span");
  placeholder.className = "skeleton";
  const text = document.createElement("span");
  text.className = "sr-only";
  text.textContent = label;
  placeholder.append(text);
  container.replaceChildren(placeholder);
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.addEventListener("load", () => {
      script.remove();
      resolve();
    });
    script.addEventListener("error", () => {
      script.remove();
      reject(new Error(`Could not load ${src}.`));
    });
    document.head.append(script);
  });
}

async function loadSemesterData(semester, file, dataKey, label) {
  if (!window[dataKey]?.[semester]) {
    await loadScript(`content/${semester}/${file}.js`).catch(() => {
      throw new Error(`${label} could not be loaded.`);
    });
  }
  const data = window[dataKey]?.[semester];
  if (!data) throw new Error(`${label} data is invalid.`);
  return data;
}

function createOptionButton(title, countLabel, onClick) {
  const button = document.createElement("button");
  const titleText = document.createElement("span");
  const countText = document.createElement("span");
  button.type = "button";
  button.className = "library-option";
  titleText.className = "library-option-title";
  titleText.textContent = title;
  countText.className = "library-option-count";
  countText.textContent = countLabel;
  button.append(titleText, countText);
  button.addEventListener("click", () => onClick(button));
  return button;
}

// Keep the native value accurate while CSS animates just the visible fill.
function setProgressValue(bar, value) {
  bar.value = value;
  bar.classList.add("animated-progress");
  bar.style.setProperty("--progress-fill", `${bar.position * 100}%`);
}
