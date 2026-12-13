// Share a single semester bulletin and the same completion stores as News.
function createModuleProgress(semester, lectures, lectureProgress) {
  const news = progressStore("news", semester);
  const lectureIds = new Set(lectures.map(lecture => lecture.id));
  let request;
  void news.refresh();

  async function loadBulletin() {
    const stored = await loadNewsFromStore(semester);
    if (stored && (stored.imported || stored.topics.length || stored.items.length)) return stored;
    return loadSemesterData(semester, "news", "newsDataBySemester", "News");
  }

  function completion(topic) {
    return lectureIds.has(topic.lectureId)
      ? { id: topic.lectureId, store: lectureProgress }
      : { id: "topic:" + topic.id, store: news };
  }

  return function createPanel(module, progressButton) {
    const panel = document.createElement("div");
    panel.className = "module-progress news-app";
    panel.textContent = "Loading progress…";
    const moduleLectures = new Set(module.lectures.map(lecture => lecture.id));
    const subjects = new Set(module.subjects.map(subject => subject.id));

    async function load() {
      try {
        request ??= loadBulletin().catch(error => {
          request = null;
          throw error;
        });
        const data = await request;
        // Several modules may teach the same subject. A linked lecture
        // identifies its module more precisely than the subject alone.
        const topics = data.topics.filter(topic => lectureIds.has(topic.lectureId)
          ? moduleLectures.has(topic.lectureId)
          : subjects.has(topic.subjectId));
        const items = data.items.filter(item => item.subjectIds?.some(id => subjects.has(id)));
        display(topics, items);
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

    function display(topics, items) {
      panel.innerHTML = `
        <div class="progress-tabs" role="group" aria-label="Progress view">
          <button type="button" class="segment-button">Tracker</button>
          <button type="button" class="segment-button">Subject News</button>
        </div>
        <div class="coverage">
          <h3>Covered in class</h3>
          <div class="coverage-controls">
            <select aria-label="Topic type"><option value="">All topics</option><option value="lecture">Lectures</option><option value="clinical">Clinical</option></select>
            <select aria-label="Exam coverage"><option value="">All exams</option><option value="midterm">Midterm</option><option value="final">Final</option></select>
            <input type="search" placeholder="Search topics" aria-label="Search covered topics">
          </div>
          <p class="coverage-count" role="status"></p>
          <ul class="news-topic-list"></ul>
        </div>
        <ul class="news-items" hidden></ul>`;
      const [tracker, announcements] = panel.querySelectorAll("button");
      const coverage = panel.querySelector(".coverage");
      const [kind, exam] = panel.querySelectorAll("select");
      const search = panel.querySelector("input");
      const count = panel.querySelector(".coverage-count");
      const list = panel.querySelector(".news-topic-list");
      const feed = panel.querySelector(".news-items");
      let visible = [];

      function select(showNews) {
        coverage.hidden = showNews;
        feed.hidden = !showNews;
        for (const button of [tracker, announcements]) {
          const active = button === (showNews ? announcements : tracker);
          button.classList.toggle("active", active);
          button.setAttribute("aria-pressed", String(active));
        }
      }
      tracker.onclick = () => select(false);
      announcements.onclick = () => select(true);
      select(false);
      for (const item of items) feed.append(renderBulletinItem(item, news));
      if (!items.length) feed.append(createTextElement("li", "No subject news yet."));

      function refresh() {
        const unread = items.filter(item => !news.ids.has(item.id)).length;
        for (const button of [progressButton, announcements]) {
          button.classList.toggle("has-unread", unread > 0);
          button.setAttribute("aria-label", button.textContent + (unread ? `, ${unread} unread` : ""));
        }
        for (const box of feed.querySelectorAll("[data-news-id]")) box.checked = news.ids.has(box.dataset.newsId);
        let done = 0;
        const boxes = list.querySelectorAll("[data-lecture-id]");
        visible.forEach((topic, index) => {
          const { id, store } = completion(topic);
          boxes[index].checked = store.ids.has(id);
          if (boxes[index].checked) done++;
        });
        count.textContent = visible.length
          ? `Your progress · ${done} of ${visible.length} done · ${visible.length - done} remaining`
          : !topics.length ? "No covered topics yet." : "No topics match these filters.";
      }

      function filter() {
        const query = search.value.trim().toLowerCase();
        visible = topics.filter(topic =>
          (!kind.value || topic.kind === kind.value) &&
          (!exam.value || topic.examScope === exam.value || topic.examScope === "both") &&
          [topic.title, topic.note].some(text => text?.toLowerCase().includes(query)));
        list.replaceChildren(...visible.map(topic => renderBulletinTopic(topic, completion(topic))));
        refresh();
      }
      for (const control of [kind, exam, search]) control.oninput = filter;
      filter();
      news.subscribe(refresh);
      lectureProgress.subscribe(refresh);
    }
    void load();
    return panel;
  };
}
