import { mountTabs, enterView } from "./view-tabs.js";
import { createModuleProgress } from "./module-progress.js";
import { studyIcon } from "./study-icons.js";
import { animateProgress } from "./tracker-effects.js";
import { createYoutubeSection } from "./library-youtube.js";

// The rows are already in place when this runs, so nothing waits on the fade:
// the placeholders lift off the top and anyone who asked for reduced motion
// gets the swap without it.
function handOffSkeleton(skeleton, host) {
  if (!skeleton?.isConnected) return Promise.resolve();
  if (!skeleton.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    skeleton.remove();
    return Promise.resolve();
  }
  host.classList.add("handoff");
  skeleton.classList.add("leaving");
  const fade = skeleton.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 160, easing: "ease-out", fill: "forwards"
  });
  return fade.finished.then(() => {
    skeleton.remove();
    host.classList.remove("handoff");
  }, () => skeleton.remove());
}

whenSignedIn(async () => {
  const params = new URLSearchParams(location.search);
  const semester = getSelectedSemester();
  const status = document.getElementById("library-status");
  const moduleList = document.getElementById("library-modules");
  const semesterProgress = document.getElementById("library-progress");
  const progressText = document.getElementById("library-progress-text");
  const progressBar = document.getElementById("library-progress-bar");
  const progressPercent = document.getElementById("library-percent");
  const quiz = document.getElementById("module-quiz");
  const progress = progressStore("lecture", semester);
  const completed = progress.ids;
  const progressUpdates = [];
  let practiceRequest;
  let youtubeRequest;
  let moduleProgress;

  function groupLectures(lectures, getGroup) {
    const groups = new Map();
    for (const lecture of lectures) {
      const group = getGroup(lecture);
      if (!groups.has(group.id)) groups.set(group.id, { ...group, lectures: [] });
      groups.get(group.id).lectures.push(lecture);
    }
    return [...groups.values()].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }

  // Every number on the page is covered-topic coverage from module-progress.js,
  // so a row can never disagree with the panel.
  function onProgress(write) {
    progressUpdates.push(write);
    // A tab opened later needs the current counts even if no more updates arrive.
    write();
  }

  function updateProgress() {
    for (const update of progressUpdates) update();
  }

  // A covered count is loading, unavailable, or empty; none of those may read
  // as a failing zero.
  function paintCount(counter, coverage) {
    if (coverage.state === "ready") {
      counter.textContent = `${coverage.done}/${coverage.total}`;
      counter.title = `${coverage.done} of ${coverage.total} covered topics done`;
      return;
    }
    counter.removeAttribute("title");
    counter.textContent = coverage.state === "loading" ? "…" : coverage.state === "empty" ? "none" : "—";
    if (coverage.state === "error") counter.title = "Covered topics could not be loaded";
    if (coverage.state === "empty") counter.title = "No covered topics yet";
  }

  function paintModule(row, coverage) {
    const ready = coverage.state === "ready";
    const previous = row.bar.value;
    row.counter.textContent = ready ? `${coverage.percent}%`
      : coverage.state === "loading" ? "…" : coverage.state === "empty" ? "none" : "—";
    row.counter.title = ready
      ? `${coverage.done} of ${coverage.total} covered topics done`
      : coverage.state === "error" ? "Covered topics could not be loaded"
        : coverage.state === "empty" ? "No covered topics yet" : "Loading covered topics";
    row.bar.hidden = !ready;
    row.topicCount.textContent = ready ? `${coverage.done} of ${coverage.total} topics complete` : "";
    row.bar.max = ready ? coverage.total : 1;
    if (ready) setProgressValue(row.bar, coverage.done);
    else row.bar.value = 0;
    row.details.classList.toggle("module-complete", ready && coverage.done === coverage.total);
    if (ready && previous !== coverage.done && row.details.open) animateProgress(row, coverage.done > previous);
  }

  let semesterRetry;
  function paintSemester(coverage) {
    const ready = coverage.state === "ready";
    progressBar.hidden = !ready;
    progressPercent.textContent = ready ? `${coverage.percent}%` : "";
    if (ready) {
      progressText.textContent = `${coverage.done} of ${coverage.total} covered topics done`;
      progressBar.max = coverage.total;
      setProgressValue(progressBar, coverage.done);
    } else {
      progressText.textContent = coverage.state === "error" ? "Covered topics could not be loaded"
        : coverage.state === "empty" ? "No covered topics yet" : "Loading covered topics…";
    }
    // A failed load keeps a visible way back instead of an empty panel.
    if (coverage.state === "error") {
      semesterRetry ??= createSemesterRetry();
      semesterRetry.hidden = false;
      semesterRetry.disabled = false;
    } else if (semesterRetry) {
      semesterRetry.hidden = true;
    }
  }

  function createSemesterRetry() {
    const button = createTextElement("button", "Retry");
    button.type = "button";
    button.className = "progress-retry";
    button.onclick = () => {
      button.disabled = true;
      moduleProgress.retry();
    };
    progressText.after(button);
    return button;
  }

  function createDisclosure(title, count, groupName, description, withBar, check) {
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    const heading = createTextElement("span", title);
    const counter = createTextElement("span", count);
    const copy = document.createElement("span");
    const content = document.createElement("div");
    if (groupName) details.name = groupName;
    heading.className = "outline-title";
    counter.className = "outline-count";
    copy.className = "outline-copy";
    content.className = "outline-content";
    copy.append(heading);
    if (description) copy.append(createTextElement("small", description));
    let bar = null;
    if (withBar) {
      // Each module carries its own bar, so the row says how far that module is
      // without opening it or doing the arithmetic from the overall number.
      bar = document.createElement("progress");
      bar.className = "outline-bar";
      bar.max = 1;
      bar.value = 0;
      bar.setAttribute("aria-hidden", "true");
      copy.append(bar);
    }
    let checkbox = null;
    if (check) {
      // A playlist's own box ticks its whole list at once. Interactive content
      // inside a summary does not open it, so this cannot fight the disclosure.
      checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "outline-check";
      checkbox.checked = check.checked();
      checkbox.indeterminate = check.partial();
      checkbox.setAttribute("aria-label", check.label);
      checkbox.addEventListener("click", event => event.stopPropagation());
      checkbox.addEventListener("change", () => check.onChange(checkbox));
    }
    summary.append(copy, counter);
    if (checkbox) summary.append(checkbox);
    details.append(summary, content);
    return { details, content, counter, bar, checkbox };
  }

  function createLectureList(lectures) {
    const list = document.createElement("ul");
    list.className = "outline-lectures";
    for (const lecture of [...lectures].sort((a, b) => a.order - b.order)) {
      const item = document.createElement("li");
      const link = createTextElement("a", lecture.title);
      link.href = `lecture.html?id=${encodeURIComponent(lecture.id)}&semester=${encodeURIComponent(semester)}`;
      item.append(createCompletionCheckbox("lecture", lecture.id, lecture.title, progress), link);
      list.append(item);
    }
    if (!list.childElementCount) list.append(createTextElement("li", "No lectures in the library for this subject yet."));
    return list;
  }

  function createSubjectContent(module, subject, returnLecture) {
    const host = document.createElement("div");
    if (subject.branches?.length) {
      for (const branch of subject.branches) {
        const lectures = subject.lectures.filter(lecture => lecture.branch === branch.id);
        const branchRow = createDisclosure(branch.title, "", `branches-${subject.id}`);
        branchRow.details.open = lectures.some(lecture => lecture.id === returnLecture?.id);
        onProgress(() => paintCount(branchRow.counter, moduleProgress.coverageOfBranch(module, subject, branch.id)));
        branchRow.content.append(createLectureList(lectures));
        host.append(branchRow.details);
      }
      const uncategorized = subject.lectures.filter(lecture => !subject.branches.some(branch => branch.id === lecture.branch));
      if (uncategorized.length) host.append(createLectureList(uncategorized));
    } else {
      host.append(createLectureList(subject.lectures));
    }
    return host;
  }

  function createSubject(module, subject, returnLecture) {
    const row = createDisclosure(subject.title, "", `subjects-${module.id}`);
    row.details.open = subject.lectures.some(lecture => lecture.id === returnLecture?.id);
    onProgress(() => paintCount(row.counter, moduleProgress.coverageOfSubject(module, subject)));
    row.content.append(createSubjectContent(module, subject, returnLecture));
    return row.details;
  }

  function loadModuleQuestions() {
    if (!practiceRequest) {
      practiceRequest = loadPracticeBank(semester).catch(error => {
        practiceRequest = undefined;
        throw error;
      });
    }
    return practiceRequest;
  }

  function createModule(module, returnLecture, infographics, destination) {
    // A subject the class studies can be in the library before it has a single
    // lecture in it: its Covered in uni tracker is still the reason to open it.
    const lectureCount = module.lectures.length ? `${module.lectures.length} lectures` : "no lectures yet";
    const row = createDisclosure(module.title, "", "modules", `${module.subjects.length} ${module.subjects.length === 1 ? "subject" : "subjects"} · ${lectureCount}`, true);
    row.details.className = "module-outline";
    row.details.querySelector("summary").prepend(studyIcon(module.id));
    row.topicCount = document.createElement("small");
    row.topicCount.className = "module-topic-count";
    row.bar.before(row.topicCount);
    onProgress(() => paintModule(row, moduleProgress.coverage(module)));

    const switcher = document.createElement("div");
    switcher.className = "segmented-control module-switch";
    switcher.setAttribute("role", "group");
    switcher.setAttribute("aria-label", `${module.title} content`);
    const requested = !!destination || params.get("module") === module.id;
    const requestedView = destination?.section === "subject-news" ? "news" : params.get("view");
    const initial = requested && ["progress", "news", "infographics", "lectures", "mcqs"].includes(requestedView)
      ? requestedView : "progress";
    // Covered in uni opens first: it is what a student comes back to between
    // lectures, and the sheets sit right behind it.
    const tabs = mountTabs(switcher, [
      { value: "progress", label: "Covered in uni", icon: moduleViewIcons.progress },
      { value: "news", label: "News" },
      {
        value: "infographics", title: "Infographics", icon: moduleViewIcons.infographics,
        attributes: { "aria-label": "Infographics" }
      },
      { value: "lectures", label: "Lectures", icon: moduleViewIcons.lectures },
      { value: "mcqs", label: "MCQs", icon: moduleViewIcons.examPractice }
    ], initial, (view, direction) => {
      selectView(view, direction);
      history.replaceState(null, "", `?${new URLSearchParams({ semester, module: module.id, view })}`);
    }, { pill: true });
    const badge = document.createElement("button");
    badge.type = "button";
    badge.className = "module-unread";
    badge.hidden = true;
    badge.innerHTML = `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg><span></span>`;
    const indicators = document.createElement("span");
    indicators.className = "module-indicators";
    row.counter.before(indicators);
    indicators.append(badge, row.counter);
    badge.onclick = event => {
      event.preventDefault();
      row.details.open = true;
      tabs.select("news");
      switcher.querySelector('[data-view="news"]')?.focus();
    };

    function updateIndicators(unread, label) {
      badge.hidden = !unread;
      badge.lastElementChild.textContent = unread;
      badge.setAttribute("aria-label", `Open news for ${module.title}, ${unread} unread`);
      tabs.update("news", { unread, attributes: { "aria-label": `Subject News, ${unread} unread` } });
      tabs.update("progress", { attributes: { "aria-label": "Covered in uni, " + label } });
    }
    const { panel: progressPanel, loaded } = moduleProgress.panel(module, updateIndicators, destination);
    row.details.addEventListener("toggle", () => {
      if (!row.details.open) progressPanel.querySelector("audio")?.pause();
    });
    const infographicsPanel = document.createElement("div");
    showSkeleton(infographicsPanel, "Loading infographics…");
    infographics.then(data => {
      const files = moduleInfographicFiles(module, data);
      tabs.update("infographics", { attributes: {
        "aria-label": `Infographics, ${files.length} ${files.length === 1 ? "file" : "files"}`
      } });
      infographicsPanel.replaceChildren(createInfographicsPanel(files));
    });
    const lecturesPanel = document.createElement("div");
    const practicePanel = document.createElement("div");
    practicePanel.className = "practice-setup";
    async function loadLectures() {
      if (lecturesPanel.childElementCount) return;
      for (const subject of module.subjects) {
        lecturesPanel.append(module.subjects.length === 1
          ? createSubjectContent(module, subject, returnLecture)
          : createSubject(module, subject, returnLecture));
      }
      youtubeRequest ??= loadSemesterData(semester, "youtube", "libraryYoutube", "YouTube playlists").catch(() => null);
      const youtube = await youtubeRequest;
      const entry = youtube?.modules?.find(item => item.moduleId === module.id && item.playlists?.length);
      if (entry) lecturesPanel.append(createYoutubeSection(entry, progress, createDisclosure));
    }
    row.content.append(tabs.frame ?? switcher, progressPanel, infographicsPanel, lecturesPanel, practicePanel);
    const panels = {
      progress: progressPanel,
      infographics: infographicsPanel,
      lectures: lecturesPanel,
      mcqs: practicePanel
    };

    let setupReady = false;
    const lectureIds = new Set(module.lectures.map(lecture => lecture.id));
    async function loadPractice() {
      if (setupReady) return;
      showSkeleton(practicePanel, "Loading practice…");
      try {
        const bank = await loadModuleQuestions();
        if (setupReady) return;
        const { groups, count } = groupModuleQuestions(bank, module, lectureIds);
        tabs.update("mcqs", { attributes: { "aria-label": `MCQs (${count})` } });
        displayPracticeList(practicePanel, groups, module.title, quiz, {
          makeDisclosure: createDisclosure,
          onExit: () => {
            semesterProgress.hidden = moduleList.hidden = false;
            switcher.querySelector("[aria-pressed=true]").focus();
            if (history.state?.moduleQuiz) history.back();
          },
          onStart: () => {
            history.pushState({ moduleQuiz: true }, "", `?${new URLSearchParams({
              semester, module: module.id, view: "mcqs"
            })}#practice`);
            semesterProgress.hidden = moduleList.hidden = true;
          }
        });
        setupReady = true;
      } catch {
        practicePanel.textContent = "Practice could not be loaded.";
        const retry = createTextElement("button", "Retry");
        retry.type = "button";
        retry.className = "segment-button";
        retry.addEventListener("click", loadPractice);
        practicePanel.append(" ", retry);
      }
    }

    let examLink;
    function selectView(view, direction) {
      if (view !== "progress") progressPanel.querySelector("audio")?.pause();
      const practice = view === "mcqs";
      // News and coverage share the bulletin, editor and loading state.
      const panelName = view === "news" ? "progress" : view;
      progressPanel.classList.toggle("show-news", view === "news");
      for (const [name, panel] of Object.entries(panels)) panel.hidden = name !== panelName;
      if (examLink) examLink.hidden = !practice;
      if (practice) loadPractice();
      if (view === "lectures") void loadLectures();
      enterView(panels[panelName], direction);
    }

    if (module.lectures.some(lecture => lecture.module) && window.examModules?.[semester]?.includes(module.id)) {
      examLink = createTextElement("a", "Exam practice");
      examLink.className = "segment-button";
      examLink.href = "exam-practice.html?" + new URLSearchParams({ semester, module: module.id });
      practicePanel.before(examLink);
    }

    row.details.open = requested || lectureIds.has(returnLecture?.id);
    // A closed module has no width to measure, so the pill takes its place when
    // the row opens.
    row.details.addEventListener("toggle", () => tabs.refreshPill());
    selectView(initial, 0);
    return { details: row.details, loaded };
  }

  async function openLibrary() {
    // The page ships row-shaped placeholders; take them over, so the library
    // keeps one shape from the first paint to the real rows. The status keeps
    // its line for screen readers only.
    const skeleton = moduleList.querySelector(".module-skeleton");
    moduleList.hidden = false;
    moduleList.setAttribute("aria-busy", "true");
    const catalog = await loadCatalog(semester);
    const { lectures } = catalog;
    moduleProgress = createModuleProgress(semester, lectures, catalog.aliases ?? {});
    // The bulletin arriving, a topic ticked or an admin edit all move the same
    // numbers, so one subscription keeps the rows and the panel in step.
    moduleProgress.subscribe(updateProgress);
    if (!lectures.length && !catalog.subjects?.length) {
      moduleList.removeAttribute("aria-busy");
      moduleList.replaceChildren();
      moduleList.hidden = true;
      status.textContent = `No lectures for Semester ${semester} yet.`;
      return;
    }

    const subjectById = new Map((catalog.subjects ?? []).map(subject => [subject.id, subject]));
    const getSubject = lecture => subjectById.get(lecture.subjectId) ?? lecture.subject;
    const groups = groupLectures(lectures, lecture => lecture.module ?? getSubject(lecture));
    const returnId = params.get("from");
    const returnLecture = lectures.find(lecture => lecture.id === (catalog.aliases?.[returnId] ?? returnId));

    const modules = groups.map(group => ({ ...group, subjects: groupLectures(group.lectures, getSubject) }));
    // The subject list, not the lecture list, decides which rows exist: a
    // subject with no lectures yet still opens its Covered in uni tracker.
    for (const subject of catalog.subjects ?? []) {
      if (!modules.some(module => module.id === subject.id)) {
        modules.push({ ...subject, lectures: [], subjects: [{ ...subject, lectures: [] }] });
      }
    }
    modules.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    onProgress(() => paintSemester(moduleProgress.coverageAll(modules)));
    const section = params.get("section");
    const subjectId = params.get("subject");
    const ids = new Set(params.getAll("item"));
    const topicModule = section === "topics" && ids.size
      ? await moduleProgress.findTopicModule(modules, ids) : null;
    const target = topicModule ?? (["topics", "subject-news"].includes(section) && subjectId
      ? modules.find(module => module.subjects.some(subject => subject.id === subjectId))
      : null);
    let targetRow;
    const infographics = loadSemesterData(semester, "infographics", "libraryInfographics", "Infographics").catch(() => null);
    for (const module of modules) {
      const destination = module === target ? { subjectId, section, ids } : null;
      const row = createModule(module, returnLecture, infographics, destination);
      moduleList.append(row.details);
      if (destination) targetRow = row;
    }
    moduleList.removeAttribute("aria-busy");
    await handOffSkeleton(skeleton, moduleList);
    status.replaceChildren();
    status.hidden = true;
    semesterProgress.hidden = moduleList.hidden = false;
    if (targetRow) {
      await targetRow.loaded;
      const kind = section === "topics" ? "topic" : "news";
      if (targetRow.details.open && !revealBulletinItems(targetRow.details, ids, kind)) {
        targetRow.details.scrollIntoView({ block: "start" });
      }
    }
  }

  openLibrary().catch(() => {
    moduleList.removeAttribute("aria-busy");
    moduleList.replaceChildren();
    moduleList.hidden = true;
    status.hidden = false;
    status.textContent = "Library could not be loaded.";
  });

  window.addEventListener("popstate", () => {
    if (!history.state?.moduleQuiz && !quiz.hidden) quiz.querySelector("button").click();
  });

  progress.subscribe(() => {
    for (const checkbox of moduleList.querySelectorAll("input[data-lecture-id]")) {
      checkbox.checked = completed.has(checkbox.dataset.lectureId);
    }
  });
  await progress.refresh();
});
