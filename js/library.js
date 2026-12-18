import { mountTabs, enterView } from "./view-tabs.js";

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
    row.counter.textContent = ready ? `${coverage.percent}%`
      : coverage.state === "loading" ? "…" : coverage.state === "empty" ? "none" : "—";
    row.counter.title = ready
      ? `${coverage.done} of ${coverage.total} covered topics done`
      : coverage.state === "error" ? "Covered topics could not be loaded"
        : coverage.state === "empty" ? "No covered topics yet" : "Loading covered topics";
    row.bar.hidden = !ready;
    row.bar.max = ready ? coverage.total : 1;
    if (ready) setProgressValue(row.bar, coverage.done);
    else row.bar.value = 0;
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

  function createRecordingGroup(title, recordings) {
    if (!recordings?.length) return null;
    const section = document.createElement("section");
    section.className = "recording-group";
    section.append(createTextElement("h3", title));
    const list = document.createElement("ul");
    list.className = "recording-list";
    let activeSection = "";
    for (const recording of recordings) {
      if (recording.section && recording.section !== activeSection) {
        activeSection = recording.section;
        const label = createTextElement("li", activeSection);
        label.className = "recording-section-label";
        list.append(label);
      }
      const item = document.createElement("li");
      const copy = document.createElement("div");
      copy.className = "recording-copy";
      if (recording.lectureId) {
        const lectureLink = createTextElement("a", recording.title);
        lectureLink.href = `lecture.html?id=${encodeURIComponent(recording.lectureId)}&semester=${encodeURIComponent(semester)}`;
        copy.append(lectureLink);
      } else {
        copy.append(createTextElement("span", recording.title));
      }
      if (recording.context) {
        copy.append(createTextElement("small", recording.context));
      }
      const play = createTextElement("button", "Play");
      play.type = "button";
      play.className = "recording-play-button";
      play.setAttribute("aria-label", `Play ${recording.title} inside the site`);
      play.addEventListener("click", () => {
        if (!/^[A-Za-z0-9_-]{10,}$/.test(recording.driveId ?? "")) return;
        openSourcePreview(`https://drive.google.com/file/d/${encodeURIComponent(recording.driveId)}/view`, recording.title);
      });
      item.append(copy, play);
      list.append(item);
    }
    section.append(list);
    return section;
  }

  function createRecordingsPanel(module, recordings) {
    const entries = module.subjects
      .map(subject => ({ subject, recordings: recordings?.subjects?.[subject.id] }))
      .filter(entry => entry.recordings);
    if (!entries.length) return null;
    const panel = document.createElement("div");
    // news-app brings the library's own Drive chip styling with it.
    panel.className = "recordings-panel news-app";
    for (const { subject, recordings: entry } of entries) {
      // One subject per module needs no second heading: the module row already
      // names it. A module holding several keeps each subject labelled.
      if (entries.length > 1) {
        const heading = document.createElement("h3");
        heading.className = "recordings-subject";
        heading.textContent = subject.title;
        panel.append(heading);
      }
      const folderLink = document.createElement("a");
      folderLink.href = entry.folderUrl;
      folderLink.target = "_blank";
      folderLink.rel = "noopener";
      folderLink.className = "topic-link recordings-folder-link";
      folderLink.setAttribute("aria-label", `Open ${subject.title} records folder in Drive`);
      folderLink.append(topicIcon("drive"), document.createTextNode("Records folder"));
      panel.append(folderLink);

      const lectureCount = entry.lectures?.length ?? 0;
      const practicalCount = entry.practical?.length ?? 0;
      const total = lectureCount + practicalCount;
      const row = createDisclosure("Recordings", `${total} files`, `recordings-${subject.id}`,
        `${lectureCount} lecture audio · ${practicalCount} practical / rounds`);
      row.details.classList.add("recordings-disclosure");
      row.content.classList.add("recordings-content");
      const lectures = createRecordingGroup("Lecture recordings", entry.lectures);
      const practical = createRecordingGroup("Practical / rounds", entry.practical);
      if (lectures) row.content.append(lectures);
      if (practical) row.content.append(practical);
      panel.append(row.details);
    }
    return panel;
  }

  function createSubject(module, subject, returnLecture) {
    const row = createDisclosure(subject.title, "", `subjects-${module.id}`);
    row.details.open = subject.lectures.some(lecture => lecture.id === returnLecture?.id);
    onProgress(() => paintCount(row.counter, moduleProgress.coverageOfSubject(module, subject)));
    row.content.append(createSubjectContent(module, subject, returnLecture));
    return row.details;
  }

  // Playlist progress rides on the lecture store with its own id namespace, so
  // it syncs per account exactly like a lecture tick and never adds to the
  // module's lecture count.
  function youtubeLectureId(playlist, video) {
    return `yt:${playlist.id}:${video.id}`;
  }

  function createYoutubePlaylist(playlist) {
    const ids = playlist.videos.map(video => youtubeLectureId(playlist, video));
    const done = () => ids.filter(id => completed.has(id)).length;
    const row = createDisclosure(playlist.title, "", `youtube-${playlist.id}`,
      `${playlist.channel} · ${playlist.videos.length} videos`, true, {
        label: `Mark every lecture in ${playlist.title} finished`,
        checked: () => ids.every(id => completed.has(id)),
        partial: () => ids.some(id => completed.has(id)) && !ids.every(id => completed.has(id)),
        onChange: checkbox => {
          // Read the state once: every set() re-renders this row, and the
          // re-render would rewrite the box before the next iteration reads it.
          const checked = checkbox.checked;
          for (const id of ids) progress.set(id, checked);
        }
      });
    row.details.className = "youtube-playlist";

    // A video whose owner blocks embedding cannot play in a frame. It is still
    // listed, and it opens on YouTube in a new tab, so no row here is ever a
    // dead player.
    const inline = playlist.videos.filter(video => video.embed !== false);

    const player = document.createElement("div");
    player.className = "youtube-player";
    player.id = `youtube-player-${playlist.id}`;
    const makeFrame = (src, title) => {
      const frame = document.createElement("div");
      frame.className = "youtube-frame";
      const iframe = document.createElement("iframe");
      iframe.src = `https://www.youtube-nocookie.com/embed/${src}`;
      iframe.title = title;
      iframe.allow = "accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture";
      iframe.allowFullscreen = true;
      frame.append(iframe);
      return frame;
    };
    let activeVideoFrame = null;
    let activeVideoItem = null;
    let playButton = null;
    const clearPlayer = () => {
      if (activeVideoFrame) {
        activeVideoFrame.remove();
        activeVideoItem.style.flexWrap = "";
        activeVideoFrame = null;
        activeVideoItem = null;
      }
      player.replaceChildren(...(playButton ? [playButton] : []));
    };
    if (inline.length === playlist.videos.length) {
      playButton = createTextElement("button", `Play these ${playlist.videos.length} videos here`);
      playButton.type = "button";
      playButton.className = "segment-button youtube-play";
      playButton.addEventListener("click", () => {
        // The player loads on request, so opening the Library costs no YouTube
        // requests and no player cookies until someone actually watches.
        clearPlayer();
        const frame = makeFrame(`videoseries?list=${encodeURIComponent(playlist.playlistId)}`, playlist.title);
        player.append(frame);
      });
      player.append(playButton);
    } else {
      // A series with blocked videos cannot play end to end in one frame, so
      // the whole-series action hands over to the playlist on YouTube.
      const watchAll = createTextElement("a", inline.length
        ? "Watch the full series on YouTube"
        : `Watch these ${playlist.videos.length} videos on YouTube`);
      watchAll.href = playlist.url;
      watchAll.target = "_blank";
      watchAll.rel = "noopener";
      watchAll.className = "segment-button youtube-play";
      player.append(watchAll);
    }

    const list = document.createElement("ul");
    list.className = "outline-lectures youtube-lectures";
    for (const video of playlist.videos) {
      const item = document.createElement("li");
      const blocked = video.embed === false;
      const link = createTextElement("a", video.title);
      if (blocked) {
        link.href = `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`;
        link.target = "_blank";
        link.rel = "noopener";
        link.title = "Opens on YouTube";
        link.setAttribute("aria-label", `Open ${video.title} on YouTube`);
      } else {
        link.href = `#${player.id}`;
        link.setAttribute("role", "button");
        link.setAttribute("aria-label", `Play ${video.title} inline`);
        link.addEventListener("click", event => {
          event.preventDefault();
          clearPlayer();
          const frame = makeFrame(`${encodeURIComponent(video.id)}?autoplay=1`, video.title);
          frame.style.flex = "1 0 100%";
          frame.style.width = "100%";
          item.style.flexWrap = "wrap";
          item.append(frame);
          activeVideoFrame = frame;
          activeVideoItem = item;
        });
        link.addEventListener("keydown", event => {
          if (event.key === " ") {
            event.preventDefault();
            link.click();
          }
        });
      }
      item.append(createCompletionCheckbox("lecture", youtubeLectureId(playlist, video), video.title, progress), link);
      list.append(item);
    }

    row.content.append(player, list);
    progressUpdates.push(() => {
      const count = done();
      row.counter.textContent = `${count}/${ids.length}`;
      row.counter.title = `${count} of ${ids.length} videos watched`;
      row.bar.max = ids.length || 1;
      setProgressValue(row.bar, count);
      row.checkbox.checked = count === ids.length;
      row.checkbox.indeterminate = count > 0 && count < ids.length;
    });
    return row.details;
  }

  function createYoutubeSection(entry) {
    const playlists = entry.playlists ?? [];
    const total = playlists.reduce((sum, playlist) => sum + playlist.videos.length, 0);
    const row = createDisclosure("", "", `youtube-${entry.moduleId}`,
      `${playlists.length} ${playlists.length === 1 ? "playlist" : "playlists"} · ${total} videos`, true);
    row.details.className = "youtube-branch";
    const icon = document.createElement("img");
    icon.src = "assets/youtube-icon.png";
    icon.alt = "YouTube";
    icon.width = 34;
    icon.height = 24;
    icon.decoding = "async";
    icon.style.display = "block";
    icon.style.objectFit = "contain";
    row.details.querySelector(".outline-title").append(icon);
    for (const playlist of playlists) row.content.append(createYoutubePlaylist(playlist));
    progressUpdates.push(() => {
      const count = playlists
        .flatMap(playlist => playlist.videos.map(video => youtubeLectureId(playlist, video)))
        .filter(id => completed.has(id)).length;
      row.counter.textContent = `${count}/${total}`;
      row.counter.title = `${count} of ${total} videos watched`;
      row.bar.max = total || 1;
      setProgressValue(row.bar, count);
    });
    return row.details;
  }

  function loadModuleQuestions() {
    if (!practiceRequest) {
      practiceRequest = loadPracticeQuestions(semester).catch(error => {
        practiceRequest = undefined;
        throw error;
      });
    }
    return practiceRequest;
  }

  function createModule(module, returnLecture, youtube, infographics, recordings) {
    // A subject the class studies can be in the library before it has a single
    // lecture in it: its Covered in uni tracker is still the reason to open it.
    const lectureCount = module.lectures.length ? `${module.lectures.length} lectures` : "no lectures yet";
    const row = createDisclosure(module.title, "", "modules", `${module.subjects.length} ${module.subjects.length === 1 ? "subject" : "subjects"} · ${lectureCount}`, true);
    row.details.className = "module-outline";
    onProgress(() => paintModule(row, moduleProgress.coverage(module)));

    const switcher = document.createElement("div");
    switcher.className = "segmented-control module-switch";
    switcher.setAttribute("role", "group");
    switcher.setAttribute("aria-label", `${module.title} content`);
    const requested = params.get("module") === module.id;
    const requestedView = params.get("view");
    const initial = requested && ["progress", "infographics", "lectures", "mcqs"].includes(requestedView)
      ? requestedView : "progress";
    const infographicFiles = moduleInfographicFiles(module, infographics);
    // Covered in uni opens first: it is what a student comes back to between
    // lectures, and the sheets sit right behind it.
    const tabs = mountTabs(switcher, [
      { value: "progress", label: "Covered in uni", icon: moduleViewIcons.progress },
      {
        value: "infographics", label: "Infographics", icon: moduleViewIcons.infographics,
        attributes: {
          "aria-label": `Infographics, ${infographicFiles.length} ${infographicFiles.length === 1 ? "file" : "files"}`
        }
      },
      { value: "lectures", label: "Lectures", icon: moduleViewIcons.lectures },
      { value: "mcqs", label: "MCQs", icon: moduleViewIcons.examPractice }
    ], initial, (view, direction) => {
      selectView(view, direction);
      history.replaceState(null, "", `?${new URLSearchParams({ semester, module: module.id, view })}`);
    });
    const progressPanel = moduleProgress.panel(module, changes => tabs.update("progress", changes));
    const infographicsPanel = createInfographicsPanel(infographicFiles);
    const lecturesPanel = document.createElement("div");
    // Recordings open the module's tracker tab: the Drive folder and the audio
    // are what a student reaches for between lectures. The tracker panel redraws
    // its own contents, so it gets a wrapper instead of the audio being appended
    // inside it.
    const coveredPanel = document.createElement("div");
    coveredPanel.className = "covered-panel";
    const recordingsPanel = createRecordingsPanel(module, recordings);
    if (recordingsPanel) coveredPanel.append(recordingsPanel);
    coveredPanel.append(progressPanel);
    const practicePanel = document.createElement("div");
    practicePanel.className = "practice-setup";
    for (const subject of module.subjects) {
      // A module that holds one subject would only repeat its own name: put that
      // subject's contents on the module row instead of a second toggle.
      lecturesPanel.append(module.subjects.length === 1
        ? createSubjectContent(module, subject, returnLecture)
        : createSubject(module, subject, returnLecture));
    }
    const youtubeEntry = youtube?.modules?.find(entry => entry.moduleId === module.id && entry.playlists?.length);
    if (youtubeEntry) lecturesPanel.append(createYoutubeSection(youtubeEntry));
    row.content.append(switcher, coveredPanel, infographicsPanel, lecturesPanel, practicePanel);
    const panels = {
      progress: coveredPanel,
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
        const records = bank.filter(question => question.moduleId
          ? question.moduleId === module.id
          : question.lectureIds?.some(id => lectureIds.has(id)));
        const questions = records.filter(isSessionQuestion);
        tabs.update("mcqs", { attributes: { "aria-label": `MCQs (${questions.length})` } });
        const subjectByLecture = new Map(module.lectures.map(lecture => [
          lecture.id,
          lecture.subject ?? { id: lecture.subjectId, title: lecture.subjectTitle }
        ]));
        const groups = module.subjects.map(subject => ({
          id: subject.id,
          moduleId: module.id,
          title: subject.title,
          questions: questions.filter(question => (question.lectureIds ?? [])
            .some(id => subjectByLecture.get(id)?.id === subject.id))
        }));
        const placed = new Set(groups.flatMap(group => group.questions));
        const unplaced = questions.filter(question => !placed.has(question));
        if (unplaced.length) {
          groups.push({
            id: "unplaced",
            moduleId: module.id,
            // Sets are named from their own source files, so this panel is the
            // module's own name when it holds everything, and a neutral bucket
            // when the module also has subject panels.
            title: groups.some(group => group.questions.length) ? "Other questions" : module.title,
            subjectLabel: "",
            questions: unplaced
          });
        }
        for (const group of groups) group.collections = groupCollections(group.questions, group.subjectLabel ?? group.title, module.title);
        displayPracticeList(practicePanel, groups, module.title, quiz, {
          makeDisclosure: (title, count, name, description) => createDisclosure(title, count, name, description),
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
      const practice = view === "mcqs";
      for (const [name, panel] of Object.entries(panels)) panel.hidden = name !== view;
      if (examLink) examLink.hidden = !practice;
      if (practice) loadPractice();
      enterView(panels[view], direction);
    }

    if (module.lectures.some(lecture => lecture.module) && window.examModules?.[semester]?.includes(module.id)) {
      examLink = createTextElement("a", "Exam practice");
      examLink.className = "segment-button";
      examLink.href = "exam-practice.html?" + new URLSearchParams({ semester, module: module.id });
      practicePanel.before(examLink);
    }

    row.details.open = requested || lectureIds.has(returnLecture?.id);
    selectView(initial, 0);
    return row.details;
  }

  async function openLibrary() {
    const [catalog, youtube, infographics, recordings] = await Promise.all([
      loadCatalog(semester),
      // Playlists, infographics and recordings are optional: a semester without them opens as before.
      loadSemesterData(semester, "youtube", "libraryYoutube", "YouTube playlists").catch(() => null),
      loadSemesterData(semester, "infographics", "libraryInfographics", "Infographics").catch(() => null),
      loadSemesterData(semester, "recordings", "libraryRecordings", "Recordings").catch(() => null)
    ]);
    const { lectures } = catalog;
    moduleProgress = createModuleProgress(semester, lectures, catalog.aliases ?? {});
    // The bulletin arriving, a topic ticked or an admin edit all move the same
    // numbers, so one subscription keeps the rows and the panel in step.
    moduleProgress.subscribe(updateProgress);
    if (!lectures.length) {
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
    for (const module of modules) moduleList.append(createModule(module, returnLecture, youtube, infographics, recordings));
    updateProgress();
    status.replaceChildren();
    status.hidden = true;
    semesterProgress.hidden = moduleList.hidden = false;
  }

  openLibrary().catch(() => { status.textContent = "Library could not be loaded."; });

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
