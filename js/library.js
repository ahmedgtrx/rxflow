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

  function countCompleted(lectures) {
    return lectures.filter(lecture => completed.has(lecture.id)).length;
  }

  function recordProgress(lectures, write) {
    progressUpdates.push(() => write(countCompleted(lectures), lectures.length));
  }

  function updateProgress() {
    for (const update of progressUpdates) update();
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
    return list;
  }

  function createSubjectContent(subject, returnLecture) {
    const host = document.createElement("div");
    if (subject.branches?.length) {
      for (const branch of subject.branches) {
        const lectures = subject.lectures.filter(lecture => lecture.branch === branch.id);
        const branchRow = createDisclosure(branch.title, "", `branches-${subject.id}`);
        branchRow.details.open = lectures.some(lecture => lecture.id === returnLecture?.id);
        recordProgress(lectures, (count, total) => { branchRow.counter.textContent = `${count}/${total}`; });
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

  function createSubject(subject, moduleId, returnLecture) {
    const row = createDisclosure(subject.title, "", `subjects-${moduleId}`);
    row.details.open = subject.lectures.some(lecture => lecture.id === returnLecture?.id);
    recordProgress(subject.lectures, (count, total) => { row.counter.textContent = `${count}/${total}`; });
    row.content.append(createSubjectContent(subject, returnLecture));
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

  function createModule(module, returnLecture, youtube) {
    const row = createDisclosure(module.title, "", "modules", `${module.subjects.length} ${module.subjects.length === 1 ? "subject" : "subjects"} · ${module.lectures.length} lectures`, true);
    row.details.className = "module-outline";
    recordProgress(module.lectures, (count, total) => {
      row.counter.textContent = `${completionPercent(count, total)}%`;
      row.bar.max = total || 1;
      setProgressValue(row.bar, count);
      row.details.dataset.completed = String(count);
      row.details.dataset.total = String(total);
    });

    const switcher = document.createElement("div");
    switcher.className = "segmented-control module-switch";
    switcher.setAttribute("role", "group");
    switcher.setAttribute("aria-label", `${module.title} content`);
    const requested = params.get("module") === module.id;
    const initial = requested && ["progress", "mcqs"].includes(params.get("view")) ? params.get("view") : "lectures";
    const tabs = mountTabs(switcher, [
      { value: "lectures", label: "Lectures", icon: moduleViewIcons.lectures },
      { value: "progress", label: "Covered in uni", icon: moduleViewIcons.progress },
      { value: "mcqs", label: "MCQs", icon: moduleViewIcons.examPractice }
    ], initial, (view, direction) => {
      selectView(view, direction);
      history.replaceState(null, "", `?${new URLSearchParams({ semester, module: module.id, view })}`);
    });
    const progressPanel = moduleProgress(module, changes => tabs.update("progress", changes));
    const lecturesPanel = document.createElement("div");
    const practicePanel = document.createElement("div");
    practicePanel.className = "practice-setup";
    for (const subject of module.subjects) {
      // A module that holds one subject would only repeat its own name: put that
      // subject's contents on the module row instead of a second toggle.
      lecturesPanel.append(module.subjects.length === 1
        ? createSubjectContent(subject, returnLecture)
        : createSubject(subject, module.id, returnLecture));
    }
    const youtubeEntry = youtube?.modules?.find(entry => entry.moduleId === module.id && entry.playlists?.length);
    if (youtubeEntry) lecturesPanel.append(createYoutubeSection(youtubeEntry));
    row.content.append(switcher, lecturesPanel, progressPanel, practicePanel);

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
      lecturesPanel.hidden = view !== "lectures";
      progressPanel.hidden = view !== "progress";
      practicePanel.hidden = !practice;
      if (examLink) examLink.hidden = !practice;
      if (practice) loadPractice();
      enterView(practice ? practicePanel : view === "progress" ? progressPanel : lecturesPanel, direction);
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
    const [catalog, youtube] = await Promise.all([
      loadCatalog(semester),
      // Playlists are optional: a semester without them opens as before.
      loadSemesterData(semester, "youtube", "libraryYoutube", "YouTube playlists").catch(() => null)
    ]);
    const { lectures } = catalog;
    moduleProgress = createModuleProgress(semester, lectures, catalog.aliases ?? {});
    if (!lectures.length) {
      status.textContent = `No lectures for Semester ${semester} yet.`;
      return;
    }

    const subjectById = new Map((catalog.subjects ?? []).map(subject => [subject.id, subject]));
    const getSubject = lecture => subjectById.get(lecture.subjectId) ?? lecture.subject;
    const groups = groupLectures(lectures, lecture => lecture.module ?? getSubject(lecture));
    const returnId = params.get("from");
    const returnLecture = lectures.find(lecture => lecture.id === (catalog.aliases?.[returnId] ?? returnId));

    recordProgress(lectures, (count, total) => {
      progressText.textContent = `${count} of ${total} lectures completed`;
      progressBar.max = total;
      setProgressValue(progressBar, count);
      progressPercent.textContent = `${completionPercent(count, total)}%`;
    });
    for (const group of groups) {
      const subjects = groupLectures(group.lectures, getSubject);
      moduleList.append(createModule({ ...group, subjects }, returnLecture, youtube));
    }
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
    updateProgress();
  });
  await progress.refresh();
});
