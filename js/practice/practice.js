function createTextElement(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

// The files that questions were converted from recorded where each answer came
// from, in the explanation field: "L2 MCQ - SHOCK.pdf, Q10. The answer marked in
// ink on the paper." or "Kasr Al Ainy question bank, Nutrition, Q12. Printed
// model answer: D." That is a note for whoever did the conversion, not a reason
// for the answer, and it tells a student nothing. Those notes are dropped here,
// so no question can show one however it was imported. A real explanation, one
// that says why the answer is right, is kept as it is.
const EXTRACTION_NOTE = [
  /\bmarked in ink\b/i,
  /\bprinted model answer\b/i,
  /\banswer key\b/i,
  /^[^.]{0,80}\.pdf\b/i,
  /\bquestion bank,\s*[^,]{1,40},\s*Q\d+\b/i,
  /\bself-assessment,\s*matching set\b/i
];

function explanationText(question) {
  const text = String(question?.explanation ?? "").trim();
  if (!text) return "";
  return EXTRACTION_NOTE.some(pattern => pattern.test(text)) ? "" : text;
}

// The paper's own question number. A set uploaded in parts used to renumber from
// 1 in every part, so part two opened on "Q27" in its label and "1." in the
// card. The number on the card is now the number on the paper and in the key.
function questionNumber(question, index) {
  return Number.isInteger(question?.paperNumber) ? question.paperNumber : index + 1;
}

function createQuestionBadge(question) {
  const importance = question.importance ?? 0;
  const { examBadge } = question;
  if (!examBadge && !question.pastExam && importance === 0) return null;

  const text = examBadge?.text ?? (question.pastExam ? "past exam👑" : `imp${"⭐".repeat(importance)}`);
  const badge = createTextElement("span", text);
  badge.className = "mcq-badge";
  badge.setAttribute("role", "img");
  badge.setAttribute("aria-label", examBadge?.label ?? (question.pastExam ? "Past exam" : `Importance ${importance} out of 3`));
  return badge;
}

let lecturePanel = null;
let lecturePanelFrame = null;
let lecturePanelCitation = null;
let lecturePanelOpenedFromHistory = false;

function closeLecturePanel() {
  if (lecturePanel?.open) lecturePanel.close();
}

function createLecturePanel() {
  const panel = document.createElement("dialog");
  const close = createTextElement("button", "X");
  const frame = document.createElement("iframe");
  panel.id = "lecture-panel";
  panel.className = "lecture-panel";
  close.type = "button";
  close.className = "lecture-panel-close";
  close.setAttribute("aria-label", "Close lecture");
  frame.title = "Lecture";
  panel.append(close, frame);

  // X button and Escape both just close the dialog; the "close" event below tidies up.
  close.addEventListener("click", closeLecturePanel);
  panel.addEventListener("close", () => {
    frame.contentWindow.location.replace("about:blank");
    document.body.style.overflow = "";
    // Remove the history entry we added on open, so Back does not land on a dead step.
    if (lecturePanelOpenedFromHistory) {
      lecturePanelOpenedFromHistory = false;
      history.back();
    }
  });
  // Escape pressed while the lecture inside the frame has focus: the frame sends us a message.
  // The frame is identified by its window, not by origin: on file:// every origin is "null",
  // so an origin check either passes for anything or fails for the real frame.
  window.addEventListener("message", event => {
    if (event.source !== frame.contentWindow) return;
    if (event.data?.lecturePanel === "close") close.click();
  });
  document.body.append(panel);
  lecturePanel = panel;
  lecturePanelFrame = frame;
}

function openLecturePanel(citation, { fromHistory = false } = {}) {
  if (!lecturePanel) createLecturePanel();
  lecturePanelCitation = citation;
  // A name the screen reader can announce when the dialog opens.
  lecturePanel.setAttribute("aria-label", `Lecture passage from ${citation.lectureTitle}`);
  // replace() loads the page without adding a browser-history step, so Back stays simple.
  lecturePanelFrame.contentWindow.location.replace(`lecture.html?id=${encodeURIComponent(citation.lectureId)}&block=${citation.blockIndex}&embed=1`);
  document.body.style.overflow = "hidden";
  if (!lecturePanel.open) lecturePanel.showModal();
  if (fromHistory) {
    lecturePanelOpenedFromHistory = true;
    return;
  }
  if (!lecturePanelOpenedFromHistory) {
    // Keep the passage itself in the entry: memory alone loses it on reload.
    history.pushState({
      lecturePanel: true,
      citation: {
        lectureId: citation.lectureId,
        blockIndex: citation.blockIndex,
        lectureTitle: citation.lectureTitle
      }
    }, "");
    lecturePanelOpenedFromHistory = true;
  }
}

function restoreLecturePanel(state) {
  if (state?.lecturePanel) {
    const citation = state.citation ?? lecturePanelCitation;
    if (citation) openLecturePanel(citation, { fromHistory: true });
    return;
  }
  lecturePanelOpenedFromHistory = false;
  closeLecturePanel();
}

window.addEventListener("popstate", event => restoreLecturePanel(event.state));
restoreLecturePanel(history.state);

function createCitations(question) {
  if (!Array.isArray(question.citations) || question.citations.length === 0) return null;
  const box = document.createElement("div");
  box.className = "mcq-citations";
  box.hidden = true;
  for (const citation of question.citations) {
    const item = document.createElement("blockquote");
    item.className = "mcq-citation";
    const label = createTextElement("strong", "Related passage from the lecture");
    label.className = "mcq-citation-label";
    const open = createTextElement("button", `Open in lecture: ${citation.lectureTitle}`);
    open.type = "button";
    open.className = "mcq-citation-open";
    open.addEventListener("click", () => openLecturePanel(citation));
    item.append(label, createTextElement("p", citation.excerpt), open);
    box.append(item);
  }
  return box;
}

// One card per question. The prompt used to be a <legend>, which the browser lays
// out in the fieldset's border area: the card's own background started below it,
// so the first line of the question sat on the page background, looked detached
// from the options, and could be clipped by the sticky bar above it. A section
// with its own heading keeps the stem, the options and the feedback inside one
// card, and the radio group keeps its name through aria-labelledby.
let renderedQuestionCount = 0;

// An EMQ block shares one option list between several stems. The list is drawn
// once, at the head of the block, and each stem below it answers with the letter
// alone, so the same options are not reprinted under every stem. The rows keep
// the shared option ids, so scoring, saved answers and the wrong-answers bank
// work exactly as they do for a normal question.
function renderSharedOptions(shared) {
  const box = document.createElement("div");
  box.className = "mcq-shared-options";
  if (shared.title) {
    const title = createTextElement("p", shared.title);
    title.className = "mcq-shared-title";
    box.append(title);
  }
  const list = document.createElement("ol");
  list.className = "mcq-shared-list";
  for (const option of shared.options ?? []) {
    const item = createTextElement("li", option.text ?? "");
    item.dataset.optionId = option.id ?? "";
    list.append(item);
  }
  box.append(list);
  return box;
}

// A question that carries a picture (an ECG, a slide, a photo) shows it with the
// stem, above the answer rows.
function renderQuestionImage(image) {
  if (!image || !image.url) return null;
  const figure = document.createElement("figure");
  figure.className = "mcq-figure";
  const img = document.createElement("img");
  img.src = image.url;
  img.alt = image.alt || "Figure for this question";
  img.loading = "lazy";
  figure.append(img);
  if (image.caption) figure.append(createTextElement("figcaption", image.caption));
  return figure;
}

function renderQuestion(question, index, session) {
  const card = document.createElement("section");
  const prompt = createTextElement("h3", `${questionNumber(question, index)}. ${question.question}`);
  const feedback = document.createElement("p");
  const citations = createCitations(question);
  const options = [];
  card.className = "mcq-question";
  // So a search result can land on this exact question.
  card.dataset.questionId = questionKey(question);
  prompt.className = "mcq-prompt";
  renderedQuestionCount += 1;
  prompt.id = `mcq-prompt-${renderedQuestionCount}`;
  card.setAttribute("role", "group");
  card.setAttribute("aria-labelledby", prompt.id);
  feedback.className = "mcq-feedback";
  feedback.setAttribute("role", "status");
  // The chip sits above the stem as a quiet label: after it, it read as part of
  // the question and crowded the first line.
  // A shared option list is drawn above the first stem of its block.
  const shared = question.sharedOptions && Array.isArray(question.sharedOptions.options) && question.sharedOptions.options.length
    ? question.sharedOptions
    : null;
  if (shared && shared.showOn) card.append(renderSharedOptions(shared));
  const badge = createQuestionBadge(question);
  if (badge) card.append(badge);
  card.append(prompt);
  const figure = renderQuestionImage(question.image);
  if (figure) card.append(figure);

  function revealAnswer(value, { silent = false } = {}) {
    const hasKey = Boolean(question.correctOptionId);
    const correct = hasKey && value === question.correctOptionId;
    const explanation = explanationText(question);
    // The verdict is its own line now: a round icon, the word at heading weight,
    // and the reason under it. It used to be the card's smallest grey type, which
    // is why a student could answer and still not see which answer was which.
    feedback.replaceChildren();
    feedback.className = "mcq-feedback";
    if (hasKey) {
      const verdict = document.createElement("span");
      verdict.className = "mcq-verdict";
      const icon = createTextElement("span", correct ? "✓" : "✗");
      icon.className = "mcq-verdict-icon";
      icon.setAttribute("aria-hidden", "true");
      verdict.append(icon, createTextElement("span", correct ? "Correct" : "Incorrect"));
      feedback.append(verdict);
      feedback.classList.add(correct ? "is-correct" : "is-incorrect");
      card.dataset.verdict = correct ? "correct" : "incorrect";
    }
    if (explanation) {
      const reason = createTextElement("span", explanation);
      reason.className = "mcq-explanation";
      feedback.append(reason);
    }
    if (citations) citations.hidden = false;
    card.classList.add("answered");
    if (!session) return;
    for (const input of options) {
      input.disabled = true;
      input.checked = input.value === value;
      const row = input.parentElement;
      const isAnswer = hasKey && input.value === question.correctOptionId;
      const isWrongPick = hasKey && input.checked && input.value !== question.correctOptionId;
      row.classList.toggle("answer-correct", isAnswer);
      row.classList.toggle("answer-incorrect", isWrongPick);
      // The rows carry the verdict themselves now: the picked row is filled red
      // and the right row green, so the "Your answer" and "Correct answer" pills
      // only repeated what the colour already said. The word is still spoken to
      // a screen reader through the row's own label.
      const tag = row.querySelector(".answer-tag");
      if (tag) {
        tag.replaceChildren();
        tag.hidden = true;
      }
      // Colour alone must not carry the verdict, so the words stay for a screen
      // reader even though they are no longer drawn on the card.
      let spoken = row.querySelector(".answer-spoken");
      if (!spoken) {
        spoken = createTextElement("span", "");
        spoken.className = "sr-only answer-spoken";
        row.append(spoken);
      }
      spoken.textContent = isAnswer ? "Correct answer" : isWrongPick ? "Your answer" : "";
    }
    if (check) check.hidden = true;
    // One short sound per answer. Restoring saved answers stays silent.
    if (!silent && question.correctOptionId) window.rxflowAnswerSound?.(correct);
  }

  let check;
  const rowOptions = shared ? shared.options : question.options;
  for (const option of rowOptions) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = `question-${index}`;
    input.value = option.id;
    input.addEventListener("change", () => {
      if (session && !session.instant) {
        check.disabled = false;
        return;
      }
      revealAnswer(input.value);
      if (session) session.onAnswer(input.value);
    });
    const tag = document.createElement("span");
    tag.className = "answer-tag";
    tag.hidden = true;
    const optionLabel = shared ? String(option.letter || option.id || "") : option.text;
    if (shared) label.classList.add("is-shared");
    label.append(input, createTextElement("span", optionLabel), tag);
    options.push(input);
    card.append(label);
  }

  if (session && !session.instant) {
    check = createTextElement("button", "Check answer");
    check.className = "primary-button";
    check.type = "button";
    check.disabled = true;
    check.addEventListener("click", () => {
      const selected = options.find(input => input.checked);
      if (!selected) return;
      revealAnswer(selected.value);
      session.onAnswer(selected.value);
    });
    card.append(check);
  }
  card.append(feedback);
  if (citations) card.append(citations);
  // A saved answer is put back as it was left, without replaying the sound.
  if (session && session.answer !== undefined) revealAnswer(session.answer, { silent: true });
  return card;
}

function renderWrittenQuestion(question, index) {
  const card = document.createElement("article");
  card.className = "mcq-question written-question";
  card.dataset.questionId = questionKey(question);
  const prompt = createTextElement("p", `${questionNumber(question, index)}. ${question.question}`);
  prompt.className = "written-prompt";
  card.append(prompt);
  if (question.examBadge) card.append(createQuestionBadge(question));

  const reveal = document.createElement("details");
  const summary = createTextElement("summary", "Show answer");
  const savedOption = question.options.find(option => option.id === question.correctOptionId);
  const answer = question.writtenAnswer ?? savedOption?.text ?? "Answer unavailable.";
  reveal.append(summary, createTextElement("p", answer));
  reveal.addEventListener("toggle", () => {
    summary.textContent = reveal.open ? "Hide answer" : "Show answer";
  });
  card.append(reveal);
  return card;
}

// The source files sometimes carry the marked option twice: "ESV", "ESV." and
// "ESV" again in one question, or the same sentence with and without its full
// stop. Two options that read the same cannot both be answers, so a student who
// picked the copy that is not the key was told they were wrong for choosing the
// right thing. One copy is kept, and it is the copy the key points at.
function optionKey(text) {
  return String(text ?? "").trim().toLowerCase().replace(/\s+/g, " ").replace(/[.,;:]+$/, "");
}

function withUniqueOptions(question) {
  if (!Array.isArray(question?.options) || question.options.length < 2) return question;
  const kept = [];
  const byKey = new Map();
  for (const option of question.options) {
    const key = optionKey(option?.text);
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, option);
      kept.push(option);
      continue;
    }
    // The twin the key points at is the one worth keeping.
    if (option.id === question.correctOptionId && existing.id !== question.correctOptionId) {
      kept[kept.indexOf(existing)] = option;
      byKey.set(key, option);
    }
  }
  return kept.length === question.options.length ? question : { ...question, options: kept };
}

function withUniqueOptionLists(questions) {
  return questions.map(withUniqueOptions);
}

// Subjects 401 and 402 share a list, so a subject's bank lives once in
// content/shared/mcq-sets.js and each semester stamps its own module id on it.
let sharedMcqSetsPromise = null;

function loadSharedMcqSets() {
  if (!sharedMcqSetsPromise) {
    sharedMcqSetsPromise = loadScript("content/shared/mcq-sets.js")
      .then(() => window.sharedMcqSets ?? null)
      .catch(() => null);
  }
  return sharedMcqSetsPromise;
}

function sharedSetsFor(semester, bank) {
  const registry = window.sharedMcqSets;
  if (!registry) return bank;
  const extra = [];
  for (const entry of Object.values(registry)) {
    const moduleId = entry?.moduleIds?.[semester];
    if (!moduleId || !Array.isArray(entry.questions)) continue;
    for (const question of entry.questions) extra.push({ ...question, moduleId });
  }
  return extra.length ? [...bank, ...extra] : bank;
}

// Resolve references before filtering since the original may belong to another lecture.
async function loadPracticeBank(semester) {
  await loadScript(`content/${semester}/mcqs.js`);
  await loadSharedMcqSets();
  if (Array.isArray(window.practiceQuestions)) {
    return sharedSetsFor(semester, resolvePlacements(window.practiceQuestions));
  }

  const legacyBank = window.lectureMcqs;
  if (!legacyBank || typeof legacyBank !== "object" || Array.isArray(legacyBank)) {
    throw new Error("Invalid MCQ bank.");
  }
  return sharedSetsFor(semester, Object.entries(legacyBank).flatMap(([lectureId, questions]) =>
    questions.map(question => ({ ...question, lectureIds: [lectureId] }))
  ));
}

async function loadPracticeQuestions(semester) {
  return withUniqueOptionLists(await loadPracticeBank(semester));
}
