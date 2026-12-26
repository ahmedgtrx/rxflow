// The infographics for one module: one row per lecture that the semester's data
// files an infographic against. content/<semester>/infographics.js is the only
// place that says which file belongs to which lecture.
//
// The row is the one a covered topic already uses, and the chip opens the same
// in-page Drive preview (sourceLink in bulletin.js), so a sheet opens the same
// way wherever a student meets it. An entry that names a `url` (a Telegram post)
// opens that instead: sourceLink keeps it a plain new-tab link.
function moduleInfographicFiles(module, data) {
  const lectures = new Map(module.lectures.map(lecture => [lecture.id, lecture]));
  const files = (data?.files ?? [])
    .filter(file => lectures.has(file.lectureId))
    .map(file => ({ ...file, lecture: lectures.get(file.lectureId) }))
    .sort((a, b) => (a.lecture.order ?? 0) - (b.lecture.order ?? 0));
  // Flashcards belong to a module even when no catalog lecture exactly matches.
  return [...files, ...(data?.decks ?? []).filter(deck => deck.moduleId === module.id && deck.cards?.length)];
}

function createInfographicsPanel(files) {
  const panel = document.createElement("div");
  panel.className = "infographics-panel news-app";

  if (!files.length) {
    const empty = createTextElement("p", "No infographics for this module yet.");
    empty.className = "infographic-empty";
    panel.append(empty);
    return panel;
  }

  const list = document.createElement("ul");
  list.className = "news-topic-list";
  for (const file of files) {
    const item = document.createElement("li");
    const row = document.createElement("div");
    const text = document.createElement("div");
    const title = document.createElement("span");
    const links = document.createElement("div");

    item.className = "news-topic";
    row.className = "news-topic-row";
    text.className = "news-topic-text";
    title.className = "topic-title";
    title.textContent = file.cards ? file.name : file.lecture.title;
    links.className = "topic-links";

    text.append(title);
    if (file.cards) {
      const count = createTextElement("p", `${file.cards.length} flashcards`);
      count.className = "infographic-file";
      text.append(count);
      const start = document.createElement("button");
      start.type = "button";
      start.className = "topic-link flashcard-start";
      start.textContent = "Study flashcards";
      start.setAttribute("aria-haspopup", "dialog");
      start.setAttribute("aria-label", `Study flashcards: ${file.name}`);
      start.onclick = () => openFlashcardDeck(file);
      links.append(start);
    } else {
      // The set's own name only says something when it is not just the lecture
      // title again: "Anatomy" under "Anatomy (Best)" is noise.
      const plain = value => value.toLowerCase().replace(/&/g, "and");
      const lectureTitle = plain(file.lecture.title);
      const setName = plain(file.name);
      if (!lectureTitle.includes(setName) && !setName.includes(lectureTitle)) {
        const note = document.createElement("p");
        note.className = "infographic-file";
        note.textContent = file.name;
        text.append(note);
      }
      links.append(sourceLink(file.url || `https://drive.google.com/file/d/${file.driveId}/view`, "Infographics", "topic-link"));
    }
    row.append(text, links);
    item.append(row);
    list.append(item);
  }
  panel.append(list);
  return panel;
}

// A study session is intentionally local to this dialog. No answers or account
// progress are recorded. Card text is rendered as text, never imported HTML.
function openFlashcardDeck(deck) {
  const dialog = document.createElement("dialog");
  dialog.className = "rx-panel flashcard-player";
  dialog.setAttribute("aria-labelledby", "flashcard-title");
  const title = createTextElement("h2", deck.name);
  title.id = "flashcard-title";
  const progress = createTextElement("p", "");
  progress.className = "flashcard-progress";
  const content = document.createElement("div");
  content.className = "flashcard-content";
  content.setAttribute("aria-live", "polite");
  const question = createTextElement("p", "");
  question.className = "flashcard-question";
  const answer = createTextElement("p", "");
  answer.className = "flashcard-answer";
  content.append(question, answer);
  const controls = document.createElement("div");
  controls.className = "flashcard-controls";
  const button = (label, action) => {
    const el = createTextElement("button", label);
    el.type = "button";
    el.className = "segment-button";
    el.onclick = action;
    return el;
  };
  let index = 0;
  let revealed = false;
  function move(delta) {
    const target = index + delta;
    if (target < 0 || target >= deck.cards.length) return;
    index = target;
    revealed = false;
    render();
    if (document.activeElement?.disabled) reveal.focus();
  }
  function flip() {
    revealed = !revealed;
    render();
  }
  const previous = button("Previous", () => move(-1));
  const reveal = button("Show answer", flip);
  reveal.classList.add("flashcard-reveal");
  const next = button("Next", () => move(1));
  const restart = button("Restart", () => {
    index = 0;
    revealed = false;
    render();
    reveal.focus();
  });
  const close = button("Close", () => dialog.close());
  close.classList.add("flashcard-close");
  controls.append(previous, reveal, next, restart, close);

  function render() {
    const card = deck.cards[index];
    progress.textContent = `Card ${index + 1} of ${deck.cards.length}`;
    question.textContent = card.front;
    answer.textContent = revealed ? card.back : "";
    answer.hidden = !revealed;
    reveal.textContent = revealed ? "Hide answer" : "Show answer";
    reveal.setAttribute("aria-expanded", String(revealed));
    previous.disabled = index === 0;
    next.disabled = index === deck.cards.length - 1;
  }
  dialog.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  const opener = document.activeElement;
  dialog.addEventListener("close", () => {
    dialog.remove();
    opener?.focus();
  }, { once: true });
  dialog.append(title, progress, content, controls);
  render();
  document.body.append(dialog);
  dialog.showModal();
  reveal.focus();
}
