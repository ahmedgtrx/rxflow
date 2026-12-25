// Share a single semester bulletin and the same completion stores as News.
// Every progress number on the Library page is read from here, so the module
// row, the subject row and the panel cannot disagree.
import { enterView } from "../shared/view-tabs.js";
import { celebrate, playRecording } from "./tracker-effects.js";
import { createTopicReorder } from "../news/topic-reorder.js";

export function createModuleProgress(semester, lectures, aliases = {}) {
  const topicProgress = progressStore("topic", semester);
  const news = progressStore("news", semester);
  const lecturesById = new Map(lectures.map(lecture => [lecture.id, lecture]));
  const coverageListeners = new Set();
  const panels = [];
  let request;
  let data;
  let preview = semesterCache(semester, "bulletin").read();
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
        preview = null;
        failure = null;
        return bulletin;
      }, error => {
        request = null;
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
    const topics = data?.topics ?? preview?.topics;
    return topics ? moduleTopics(module, topics, aliases) : null;
  }

  async function findTopicModule(modules, ids) {
    const bulletin = await loadBulletinOnce();
    const matches = bulletin?.topics.filter(topic => ids.has(topic.id));
    if (matches?.length) return modules.find(module => moduleTopics(module, matches, aliases).length);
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

  function createPanel(module, updateButton, destination) {
    const panel = document.createElement("div");
    panel.className = "module-progress news-app";
    showSkeleton(panel, "Loading progress…");
    const subjects = new Set(module.subjects.map(subject => subject.id));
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
        <div class="coverage">
          <div class="coverage-layout">
            <div class="coverage-subjects" role="group" aria-label="Subjects"></div>
            <div class="coverage-content">
              <div class="coverage-heading">
                <div class="section-picker">
                  <strong></strong>
                  <span class="section-count"></span>
                  <select aria-label="Choose subject"></select>
                </div>
                <button class="admin-button finish-order" type="button" hidden>Done</button>
                <span class="coverage-exam"></span>
              </div>
              <div class="coverage-sections"></div>
            </div>
          </div>
        </div>
        <div class="subject-news"><div class="news-actions"></div><ul class="news-items"></ul></div>`;
      const coverage = panel.querySelector(".coverage");
      const sidebar = coverage.querySelector(".coverage-subjects");
      const heading = coverage.querySelector(".coverage-heading");
      const picker = heading.querySelector("select");
      const title = heading.querySelector("strong");
      const sectionCount = heading.querySelector(".section-count");
      const finishOrder = heading.querySelector(".finish-order");
      const exam = heading.querySelector(".coverage-exam");
      const list = coverage.querySelector(".coverage-sections");
      let sections = [];
      let selectedKey;
      let activeSection;
      list.addEventListener("click", event => playRecording(event, panel));
      list.addEventListener("change", event => {
        const box = event.target;
        if (!box.matches("[data-topic-id]")) return;
        const { done, total } = coverageOfModule(module);
        celebrate(box, activeSection.container, done, total);
      });
      picker.onchange = () => selectSection(sections[picker.selectedIndex]);
      const feed = panel.querySelector(".news-items");
      const subjectNews = panel.querySelector(".subject-news");
      let topics, items;
      let editor;
      let reorder;
      // An admin-only control that fails to build must not take the whole panel
      // with it: the topics are still readable without the editing tools.
      if (canEdit) {
        try {
          reorder = createTopicReorder(panel, async (original, ordered) => {
            await data.ensureStored();
            await reorderTopics(semester, original, ordered);
          }, reload);
          editor = createBulletinEditor({ semester, module, getData: () => data, reload, statusHost: panel });
          editor.attachTopics(list);
          editor.attachItems(subjectNews.querySelector(".news-actions"), feed);
        } catch (error) {
          console.error("Admin controls could not be built", error);
          editor = reorder = null;
        }
      }

      function setOrdering(enabled) {
        reorder?.cancel();
        panel.classList.toggle("reorder-mode", enabled);
        finishOrder.hidden = !enabled;
      }
      finishOrder.onclick = () => setOrdering(false);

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
        const counts = coverageOfModule(module);
        const label = counts.state === "ready"
          ? `${counts.done} of ${counts.total} covered topics done`
          : counts.state === "empty" ? "No covered topics yet"
            : counts.state === "error" ? "Covered topics could not be loaded" : "Loading covered topics";
        updateButton(unread, label);
        for (const box of feed.querySelectorAll("[data-news-id]")) box.checked = news.ids.has(box.dataset.newsId);
        for (const box of list.querySelectorAll("input[data-topic-id]")) {
          box.checked = topicProgress.ids.has(box.dataset.topicId);
        }
        for (const { group, counter, option } of sections) {
          const { done, total } = coverageOf(group.topics, topicProgress.ids);
          if (activeSection?.group === group) sectionCount.textContent = done + "/" + total;
          counter.textContent = `${done}/${total}`;
          option.textContent = `${group.title} · ${done}/${total}`;
        }
      }

      function selectSection(active) {
        if (active === activeSection) return;
        setOrdering(false);
        const previous = activeSection;
        activeSection = active;
        previous?.container.querySelector("audio")?.pause();
        selectedKey = active.group.key;
        picker.selectedIndex = sections.indexOf(active);
        sectionCount.textContent = active.counter.textContent;
        title.textContent = active.group.title;
        exam.textContent = active.sharedExam || "";
        heading.querySelector(".coverage-add")?.remove();
        if (active.add) heading.append(active.add);
        for (const section of sections) {
          section.container.hidden = section !== active;
          section.button.setAttribute("aria-pressed", String(section === active));
        }
        if (previous) {
          enterView(active.container, sections.indexOf(active) - sections.indexOf(previous), 160);
          const distance = previous.button.offsetTop - active.button.offsetTop;
          if (distance && matchMedia("(prefers-reduced-motion: no-preference)").matches) {
            active.button.animate([{ transform: `translateY(${distance}px)` }, { transform: "none" }],
              { duration: 180, easing: "ease-out", pseudoElement: "::before" });
          }
        }
      }

      function renderTopics() {
        reorder?.cancel();
        activeSection = null;
        list.replaceChildren();
        sidebar.replaceChildren();
        picker.replaceChildren();
        const groups = groupCoveredTopics(module.subjects, topics, lecturesById, aliases, canEdit);
        sidebar.hidden = picker.hidden = groups.length < 2;
        sections = groups.map(group => {
          group.title ??= module.subjects[0]?.title || module.title;
          const button = createTextElement("button", group.title);
          button.type = "button";
          const counter = document.createElement("span");
          button.append(counter);
          sidebar.append(button);
          const option = document.createElement("option");
          picker.append(option);

          const container = document.createElement("div");
          list.append(container);
          const [upcoming, covered] = topicOrderLists(group.topics);
          const scope = covered[0]?.examScope;
          const sharedExam = scope && covered.every(topic => topic.examScope === scope) && topicExamLabel(scope);
          for (const entries of [upcoming, covered]) {
            if (!entries.length) continue;
            const topicList = document.createElement("ul");
            topicList.className = "news-topic-list";
            topicList.setAttribute("aria-label", entries === upcoming ? "Next lectures" : "Covered topics");
            for (const topic of entries) {
              const startOrder = entries.length > 1 ? () => {
                setOrdering(true);
                row.querySelector(".topic-grip").focus();
              } : null;
              const menu = editor?.topicMenu(topic, topicList, startOrder);
              const row = renderBulletinTopic(topic, topicProgress, menu, entries === covered && sharedExam, group.title);
              reorder?.attach(row, topic, entries.length);
              topicList.append(row);
            }
            container.append(topicList);
          }
          if (!group.topics.length) container.append(createTextElement("p", "No covered topics yet."));
          const add = editor?.topicAdder(group, container.firstElementChild);
          const section = { group, button, counter, option, container, sharedExam, add };
          button.onclick = () => selectSection(section);
          return section;
        });
        selectSection(sections.find(section => section.group.key === selectedKey)
          ?? sections.find(({ group }) => destination?.section === "topics"
            && group.topics.some(topic => destination.ids.has(topic.id)))
          ?? sections.find(({ group }) => group.subjectId === destination?.subjectId && group.topics.length)
          ?? sections.find(({ group }) => group.subjectId === destination?.subjectId)
          ?? sections.find(section => section.group.topics.length) ?? sections[0]);
        refresh();
      }

      panels.push(update);
      update();
      news.subscribe(refresh);
      topicProgress.subscribe(refresh);
    }
    return { panel, loaded: load() };
  }

  return {
    panel: createPanel,
    findTopicModule,
    coverage: coverageOfModule,
    coverageAll,
    coverageOfSubject,
    coverageOfBranch,
    subscribe: update => coverageListeners.add(update),
    retry,
    ready
  };
}
