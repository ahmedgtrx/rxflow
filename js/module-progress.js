// Share a single semester bulletin and the same completion stores as News.
function createModuleProgress(semester, lectures) {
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
    const branchGroups = module.subjects.flatMap(subject => (subject.branches ?? []).map(branch => ({
      key: `${subject.id}:${branch.id}`,
      subjectId: subject.id,
      ...branch,
      topics: []
    })));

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
          <div class="coverage-actions"></div>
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
        editor.attachTopics(coverage.querySelector(".coverage-actions"), list);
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
        // A linked lecture identifies the module when several teach the same subject.
        topics = data.topics.filter(topic => lectureIds.has(topic.lectureId)
          ? moduleLectures.has(topic.lectureId)
          : subjects.has(topic.subjectId));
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

      function renderTopics() {
        visible = topics;
        list.replaceChildren();
        const groups = branchGroups.length
          ? branchGroups.map(group => ({ ...group, topics: visible.filter(topic => {
            const lecture = lecturesById.get(topic.lectureId);
            const branchId = topic.branch ?? lecture?.branch;
            return branchId === group.id && topic.subjectId === group.subjectId;
          }) }))
          : [{ key: "all", title: "", topics: visible }];
        const groupedTopics = new Set(groups.flatMap(group => group.topics));
        const ungrouped = visible.filter(topic => !groupedTopics.has(topic));
        if (branchGroups.length) {
          if (ungrouped.length) groups.push({ key: "other", title: "Other topics", topics: ungrouped });
          for (const group of groups) {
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
            topicList.append(...group.topics.map(topic => renderBulletinTopic(topic, topicProgress, editor?.topicMenu(topic))));
            if (!group.topics.length) topicList.append(createTextElement("li", "No covered topics yet."));
            section.append(topicList);
            list.append(section);
          }
        } else {
          const topicList = document.createElement("ul");
          topicList.className = "news-topic-list";
          topicList.append(...visible.map(topic => renderBulletinTopic(topic, topicProgress, editor?.topicMenu(topic))));
          if (!visible.length) topicList.append(createTextElement("li", "No covered topics yet."));
          list.append(topicList);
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
