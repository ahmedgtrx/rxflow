// Share a single semester bulletin and the same completion stores as News.
// Every progress number on the Library page is read from here, so the module
// row, the subject row and the panel cannot disagree.
function createModuleProgress(semester, lectures, aliases = {}) {
  const topicProgress = progressStore("topic", semester);
  const news = progressStore("news", semester);
  const lecturesById = new Map(lectures.map(lecture => [lecture.id, lecture]));
  const coverageListeners = new Set();
  const panels = [];
  let request;
  let data;
  let failure = null;

  void news.refresh();
  const storesReady = topicProgress.refresh();

  const admin = rxIsSemesterAdmin(semester);

  function notifyCoverage() {
    for (const update of coverageListeners) update();
  }

  // One bulletin per page, remembered either way: a failure is reported to the
  // rows so they can say so, and retry() clears it.
  function loadBulletinOnce() {
    request ??= loadBulletin(semester)
      .then(bulletin => {
        data = bulletin;
        failure = null;
        return bulletin;
      }, error => {
        request = null;
        // A refresh that fails keeps the numbers already on screen.
        if (!data) failure = error;
        return null;
      })
      .finally(notifyCoverage);
    return request;
  }

  const ready = Promise.all([storesReady, loadBulletinOnce()]);

  function retry() {
    request = null;
    failure = null;
    notifyCoverage();
    void storesReady.then(loadBulletinOnce);
    return ready;
  }

  function topicsOf(module) {
    return data ? moduleTopics(module, data.topics, aliases) : null;
  }

  function counted(state, topics) {
    const counts = coverageOf(topics, topicProgress.ids);
    return { ...counts, state: counts.total ? state : "empty" };
  }

  function coverageOfModule(module) {
    if (failure) return { state: "error", done: 0, total: 0, percent: 0 };
    const topics = topicsOf(module);
    if (!topics) return { state: "loading", done: 0, total: 0, percent: 0 };
    return counted("ready", topics);
  }

  function coverageAll(modules) {
    if (failure) return { state: "error", done: 0, total: 0, percent: 0 };
    const counts = modules.map(coverageOfModule);
    if (counts.some(count => count.state === "loading")) {
      return { state: "loading", done: 0, total: 0, percent: 0 };
    }
    const done = counts.reduce((sum, count) => sum + count.done, 0);
    const total = counts.reduce((sum, count) => sum + count.total, 0);
    return { state: total ? "ready" : "empty", done, total, percent: completionPercent(done, total) };
  }

  function coverageOfSubject(module, subject) {
    if (failure) return { state: "error", done: 0, total: 0, percent: 0 };
    const topics = topicsOf(module);
    if (!topics) return { state: "loading", done: 0, total: 0, percent: 0 };
    return counted("ready",
      topics.filter(topic => topicSubject(topic, lecturesById, aliases) === subject.id));
  }

  function coverageOfBranch(module, subject, branch) {
    if (failure) return { state: "error", done: 0, total: 0, percent: 0 };
    const topics = topicsOf(module);
    if (!topics) return { state: "loading", done: 0, total: 0, percent: 0 };
    return counted("ready",
      topics.filter(topic => topicSubject(topic, lecturesById, aliases) === subject.id
        && topicBranch(topic, lecturesById, aliases) === branch));
  }

  topicProgress.subscribe(notifyCoverage);

  async function reload() {
    request = null;
    if (!await loadBulletinOnce()) throw new Error("Saved, but refresh failed. Reload the page.");
    for (const update of panels) update();
  }

  function createPanel(module, updateButton) {
    const panel = document.createElement("div");
    panel.className = "module-progress news-app";
    showSkeleton(panel, "Loading progress…");
    const subjects = new Set(module.subjects.map(subject => subject.id));
    // A module divided into branches, or holding more than one subject, gets one
    // section per part; each section files the topics added from it under its
    // own subject, so the add control needs no subject picker.
    const sections = module.subjects.flatMap(subject => (subject.branches ?? []).length
      ? subject.branches.map(branch => ({
        key: `${subject.id}:${branch.id}`,
        title: branch.title,
        subjectId: subject.id,
        branch: branch.id,
        kind: "lecture"
      }))
      : module.subjects.length > 1
        ? [{ key: `${subject.id}:all`, title: subject.title, subjectId: subject.id, branch: null, kind: "lecture" }]
        : []);

    async function load() {
      try {
        const [bulletin, isAdmin] = await Promise.all([loadBulletinOnce(), admin]);
        if (!bulletin) throw failure ?? new Error("Progress could not be loaded.");
        display(isAdmin && bulletin.writable);
      } catch {
        const retry = createTextElement("button", "Retry");
        retry.type = "button";
        retry.className = "segment-button";
        retry.onclick = () => {
          retry.disabled = true;
          void load();
        };
        panel.replaceChildren("Could not load progress. ", retry);
      }
    }

    function display(canEdit) {
      panel.innerHTML = `
        <div class="progress-tabs" role="group" aria-label="Covered in uni">
          <button type="button" class="segment-button">Tracker</button>
          <button type="button" class="segment-button">Subject News</button>
        </div>
        <div class="coverage">
          <p class="coverage-count" role="status"></p>
          <div class="news-topic-list"></div>
        </div>
        <div class="subject-news" hidden><div class="news-actions"></div><ul class="news-items"></ul></div>`;
      const [tracker, announcements] = panel.querySelectorAll("button");
      const coverage = panel.querySelector(".coverage");
      const count = panel.querySelector(".coverage-count");
      const list = panel.querySelector(".news-topic-list");
      const feed = panel.querySelector(".news-items");
      const subjectNews = panel.querySelector(".subject-news");
      let topics, items;
      let visible = [];
      let editor;
      if (canEdit) {
        editor = createBulletinEditor({ semester, module, getData: () => data, reload, statusHost: panel });
        editor.attachTopics(list);
        editor.attachItems(subjectNews.querySelector(".news-actions"), feed);
      }

      function select(showNews) {
        coverage.hidden = showNews;
        subjectNews.hidden = !showNews;
        for (const button of [tracker, announcements]) {
          const active = button === (showNews ? announcements : tracker);
          button.classList.toggle("active", active);
          button.setAttribute("aria-pressed", String(active));
        }
      }
      tracker.onclick = () => select(false);
      announcements.onclick = () => select(true);
      select(false);

      function update() {
        topics = topicsOf(module) ?? [];
        items = data.items.filter(item => item.subjectIds?.some(id => subjects.has(id)));
        feed.replaceChildren();
        for (const item of items) {
          const controls = newsTagsAvailable && editor?.itemControls(item);
          feed.append(renderBulletinItem(item, news, controls));
        }
        if (!items.length) feed.append(createTextElement("li", "No subject news yet."));
        renderTopics();
      }

      function refresh() {
        const unread = items.filter(item => !news.ids.has(item.id)).length;
        const unreadLabel = unread ? `, ${unread} unread` : "";
        announcements.classList.toggle("has-unread", unread > 0);
        announcements.setAttribute("aria-label", "Subject News" + unreadLabel);
        const counts = coverageOfModule(module);
        const label = counts.state === "ready"
          ? `${counts.done} of ${counts.total} covered topics done`
          : counts.state === "empty" ? "No covered topics yet"
            : counts.state === "error" ? "Covered topics could not be loaded" : "Loading covered topics";
        updateButton({ unread, attributes: { "aria-label": "Covered in uni, " + label + unreadLabel } });
        for (const box of feed.querySelectorAll("[data-news-id]")) box.checked = news.ids.has(box.dataset.newsId);
        for (const box of list.querySelectorAll("[data-topic-id]")) {
          box.checked = topicProgress.ids.has(box.dataset.topicId);
        }
        count.textContent = counts.state === "ready"
          ? `Your progress · ${counts.done} of ${counts.total} done · ${counts.total - counts.done} remaining`
          : counts.state === "empty" ? "No covered topics yet."
            : counts.state === "error" ? "Covered topics could not be loaded."
              : "Loading covered topics…";
      }

      // Every topic belongs to the subject (and branch) it was filed under. A
      // topic with neither is a clinical round, which keeps its own section -
      // but only where the catalog splits that subject into branches. A subject
      // with no branches is one list, and its topics belong in it, not in a
      // second "Clinical" section beside it.
      function sectionKey(topic) {
        const subject = topicSubject(topic, lecturesById, aliases);
        const branch = topicBranch(topic, lecturesById, aliases);
        if (branch) return `${subject}:${branch}`;
        const entry = module.subjects.find(item => item.id === subject);
        return (entry?.branches ?? []).length ? `${subject}:clinical` : `${subject}:all`;
      }

      function clinicalSections() {
        const ids = [...new Set([...module.subjects.map(subject => subject.id), ...visible.map(topic => topicSubject(topic, lecturesById, aliases))])]
          .filter(Boolean);
        return ids.map(id => ({
          key: `${id}:clinical`,
          title: ids.length > 1
            ? `Clinical · ${module.subjects.find(subject => subject.id === id)?.title ?? id}`
            : "Clinical",
          subjectId: id,
          branch: null,
          kind: "clinical"
        }));
      }

      function renderSection(group, canEdit) {
        const section = document.createElement("details");
        section.className = "coverage-branch";
        section.open = true;
        if (group.title) {
          const heading = document.createElement("summary");
          heading.textContent = group.title;
          section.append(heading);
        }
        const topicList = document.createElement("ul");
        topicList.className = "news-topic-list";
        topicList.append(...group.topics.map(topic => renderBulletinTopic(topic, topicProgress, editor?.topicMenu(topic, topicList))));
        if (!group.topics.length) topicList.append(createTextElement("li", "No covered topics yet."));
        section.append(topicList);
        if (canEdit) section.insertBefore(editor.topicAdder(group, topicList), topicList);
        return section;
      }

      function renderTopics() {
        visible = topics;
        list.replaceChildren();
        if (!sections.length) {
          // One subject with no branches: the whole list is that subject, so the
          // add control sits above it instead of in a section heading.
          const topicList = document.createElement("ul");
          topicList.className = "news-topic-list";
          topicList.append(...visible.map(topic => renderBulletinTopic(topic, topicProgress, editor?.topicMenu(topic, topicList))));
          if (!visible.length) topicList.append(createTextElement("li", "No covered topics yet."));
          if (editor) list.append(editor.topicAdder({ subjectId: module.subjects[0]?.id, branch: null, kind: "lecture" }, topicList));
          list.append(topicList);
          refresh();
          return;
        }
        const groups = [...sections, ...clinicalSections()].map(group => ({ ...group, topics: [] }));
        const byKey = new Map(groups.map(group => [group.key, group]));
        for (const topic of visible) {
          const subject = topicSubject(topic, lecturesById, aliases);
          const group = byKey.get(sectionKey(topic)) ?? byKey.get(`${subject}:clinical`)
            ?? groups[groups.length - 1];
          group.topics.push(topic);
        }
        const canEdit = Boolean(editor);
        for (const group of groups) {
          // An empty clinical section is only worth a row where a round can be
          // added to it, and then only in a module that holds a single subject.
          if (group.kind === "clinical" && !group.topics.length && !(canEdit && module.subjects.length === 1)) continue;
          list.append(renderSection(group, canEdit));
        }
        refresh();
      }

      panels.push(update);
      update();
      news.subscribe(refresh);
      topicProgress.subscribe(refresh);
    }
    void load();
    return panel;
  }

  return {
    panel: createPanel,
    coverage: coverageOfModule,
    coverageAll,
    coverageOfSubject,
    coverageOfBranch,
    subscribe: update => coverageListeners.add(update),
    retry,
    ready
  };
}
