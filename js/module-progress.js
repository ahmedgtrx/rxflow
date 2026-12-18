// Share a single semester bulletin and the same completion stores as News.
function createModuleProgress(semester, lectures, aliases = {}) {
  const topicProgress = progressStore("topic", semester);
  const news = progressStore("news", semester);
  const lectureIds = new Set(lectures.map(lecture => lecture.id));
  let request;
  void news.refresh();
  void topicProgress.refresh();

  const admin = rxIsSiteAdmin();
  const panels = [];
  let data;

  async function reload() {
    request = loadBulletin(semester);
    try {
      data = await request;
      for (const update of panels) update();
    } catch {
      request = null;
      throw new Error("Saved, but refresh failed. Reload the page.");
    }
  }

  return function createPanel(module, updateButton) {
    const panel = document.createElement("div");
    panel.className = "module-progress news-app";
    showSkeleton(panel, "Loading progress…");
    const moduleLectures = new Set(module.lectures.map(lecture => lecture.id));
    const subjects = new Set(module.subjects.map(subject => subject.id));
    const lecturesById = new Map(module.lectures.map(lecture => [lecture.id, lecture]));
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
        request ??= loadBulletin(semester);
        const [bulletin, isAdmin] = await Promise.all([request, admin]);
        data = bulletin;
        display(isAdmin && data.writable);
      } catch {
        request = null;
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

      // A topic can be filed against a lecture that has since been replaced by
      // another one (a book split into its chapters, a renamed lecture). The
      // catalog aliases say where that id went, so the row stays in its module.
      function topicLectureId(topic) {
        return topic.lectureId ? (aliases[topic.lectureId] ?? topic.lectureId) : null;
      }

      function update() {
        // A linked lecture identifies the module when several teach the same subject.
        topics = data.topics.filter(topic => {
          const lectureId = topicLectureId(topic);
          return lectureId ? moduleLectures.has(lectureId) : subjects.has(topic.subjectId);
        });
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
        const completed = topics.filter(topic => topicProgress.ids.has(topic.id)).length;
        const percent = completionPercent(completed, topics.length);
        const title = topics.length ? `${completed} of ${topics.length} topics (${percent}%)` : "No covered topics yet";
        updateButton({ unread, percent, title, attributes: { "aria-label": "Covered in uni, " + title + unreadLabel } });
        for (const box of feed.querySelectorAll("[data-news-id]")) box.checked = news.ids.has(box.dataset.newsId);
        let done = 0;
        for (const box of list.querySelectorAll("[data-topic-id]")) {
          box.checked = topicProgress.ids.has(box.dataset.topicId);
          if (box.checked) done++;
        }
        count.textContent = visible.length
          ? `Your progress · ${done} of ${visible.length} done · ${visible.length - done} remaining`
          : !topics.length ? "No covered topics yet." : "No topics match these filters.";
      }

      // Every topic belongs to the subject (and branch) it was filed under. A
      // topic with neither is a clinical round, which keeps its own section -
      // but only where the catalog splits that subject into branches. A subject
      // with no branches is one list, and its topics belong in it, not in a
      // second "Clinical" section beside it.
      function sectionKey(topic) {
        const branch = topic.branch || lecturesById.get(topicLectureId(topic))?.branch;
        if (branch) return `${topic.subjectId}:${branch}`;
        const subject = module.subjects.find(entry => entry.id === topic.subjectId);
        return (subject?.branches ?? []).length ? `${topic.subjectId}:clinical` : `${topic.subjectId}:all`;
      }

      function clinicalSections() {
        const ids = [...new Set([...module.subjects.map(subject => subject.id), ...visible.map(topic => topic.subjectId)])]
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
          const group = byKey.get(sectionKey(topic)) ?? byKey.get(`${topic.subjectId}:clinical`)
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
  };
}
