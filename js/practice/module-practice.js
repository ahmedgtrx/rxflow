function isSessionQuestion(question) {
  return !question.showAsWritten && Array.isArray(question.options) && question.options.length > 1;
}

// A question with no correct answer cannot be scored: every choice would come back
// wrong. It still counts on the row (the paper has 96 questions), but a session
// only runs the ones that have a key, so a set with a few still unanswered works
// for everything else.
function scorable(questions) {
  return questions.filter(question => question.correctOptionId);
}

const FEED_CHUNK = 20;

function answersKey(key) {
  return accountKey(getSelectedSemester() + ":answers:" + key);
}

function readSavedAnswers(storeKey) {
  if (!storeKey) return {};
  try {
    const raw = localStorage.getItem(answersKey(storeKey)) ??
      localStorage.getItem(accountKey("rxflow-mcq-answers:" + storeKey));
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeSavedAnswers(storeKey, saved) {
  if (!storeKey) return true;
  try {
    localStorage.setItem(answersKey(storeKey), JSON.stringify(saved));
    return true;
  } catch {
    return false;
  }
}

function uniqueQuestions(questions) {
  return [...new Map(questions.map(q => [questionKey(q), q])).values()];
}

// Only used to read a previously claimed local answer from legacy 402 banks.
function oldPromptKey(question) {
  return question.question.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 140);
}

function snapshotAnswers(answers) {
  const saved = {};
  for (const [question, optionId] of answers) {
    const option = (question.options ?? []).find(entry => entry.id === optionId);
    if (!option) continue;
    // The text is stored with the id: a duplicate option may be dropped later,
    // and the answer still has to point at the copy that stayed.
    saved[questionKey(question)] = { id: option.id, text: option.text };
  }
  return saved;
}

function restoreAnswers(questions, storeKey) {
  const saved = readSavedAnswers(storeKey);
  const answers = new Map();
  for (const question of questions) {
    const entry = saved[questionKey(question)] ?? saved[oldPromptKey(question)];
    if (!entry) continue;
    const options = question.options ?? [];
    const match = options.find(option => optionKey(option.text) === optionKey(entry.text)) ??
      options.find(option => option.id === entry.id);
    if (match) answers.set(question, match.id);
  }
  return answers;
}

// Mixed practice builds a new list every time, so its key comes from the
// questions themselves rather than from a row in the list.
function mixedStoreKey(moduleTitle, questions, key = questionKey) {
  const seed = questions.map(key).sort().join("|");
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) % 2147483647;
  }
  return `mixed|${moduleTitle}|${questions.length}|${hash}`;
}

// Older sessions used the selection before duplicate questions were removed.
function migrateMixedAnswers(moduleTitle, pickedQuestions, storeKey) {
  const key = getSelectedSemester() === "402" ? oldPromptKey : questionKey;
  const oldKey = mixedStoreKey(moduleTitle, pickedQuestions, key);
  if (oldKey === storeKey) return;
  try {
    const imported = localStorage.getItem(accountKey("rxflow-mcq-answers:" + oldKey));
    if (imported && !localStorage.getItem(answersKey(storeKey))) {
      localStorage.setItem(answersKey(storeKey), imported);
    }
  } catch { /* Local storage is optional. */ }
}

// One row per set, named "Subject · Topic" from the source names in the bank.
function groupCollections(questions, subjectTitle, moduleTitle) {
  const groups = new Map();
  for (const question of questions) {
    const set = describeQuestionSet(question, subjectTitle);
    if (!groups.has(set.key)) {
      groups.set(set.key, {
        // The key is what the answers are saved under, so the row keeps it.
        key: set.key,
        kind: set.kind,
        topic: set.topic,
        year: set.year,
        subject: set.subject || moduleTitle || "",
        questions: [],
      });
    }
    groups.get(set.key).questions.push(question);
  }
  return [...groups.values()]
    .map(collection => ({
      ...collection,
      name: setLabel(collection.subject, collection.topic),
      // One row per set; a set uploaded in parts opens into them.
      parts: splitSetParts(collection.questions),
    }))
    .sort(compareSets);
}

function groupModuleQuestions(bank, module, lectureIds) {
  const matching = bank.filter(question => question.moduleId
    ? question.moduleId === module.id
    : question.lectureIds?.some(id => lectureIds.has(id)));
  const questions = withUniqueOptionLists(matching).filter(isSessionQuestion);
  const subjectByLecture = new Map(module.lectures.map(lecture => [
    lecture.id,
    lecture.subject?.id ?? lecture.subjectId
  ]));
  const groups = module.subjects.map(subject => ({
    id: subject.id,
    moduleId: module.id,
    title: subject.title,
    questions: questions.filter(question => (question.lectureIds ?? [])
      .some(id => subjectByLecture.get(id) === subject.id))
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
  return { groups, count: questions.length };
}

function createCollectionChip(collection) {
  const label = setChipLabel(collection.kind, collection.year);
  if (!label) return null;
  const chip = createTextElement("span", label);
  chip.className = "set-chip";
  chip.dataset.kind = collection.kind;
  return chip;
}

// How much of a set is already answered. A set is read through its parts, so
// the set's own count is the sum of the parts; a set with no parts reads the
// answers saved against the set itself.
function answeredIn(storeKey, questions) {
  const saved = readSavedAnswers(storeKey);
  return questions.filter(question => saved[questionKey(question)] ?? saved[oldPromptKey(question)]).length;
}

function collectionProgress(collection, moduleTitle) {
  const total = collection.questions.length;
  const parts = collection.parts ?? [];
  const answered = parts.length
    ? parts.reduce((sum, part) => sum + answeredIn(`${moduleTitle}|${collection.key}|${part.key}`, part.questions), 0)
    : answeredIn(`${moduleTitle}|${collection.key}`, collection.questions);
  return { total, answered, done: total > 0 && answered >= total };
}

// The module's practice tab is a grid of cards, one per set, plus the two that
// cut across sets. Nothing is nested: a set long enough to be sat in parts opens
// on its own screen with one box per part, so a student sees the parts and
// nothing else, one tap from the set.
function createSetCard(collection, moduleTitle, onOpen) {
  const card = document.createElement("button");
  const head = document.createElement("span");
  const name = createTextElement("span", collection.name);
  const meta = document.createElement("span");
  const total = collection.questions.length;
  const parts = collection.parts ?? [];
  const { answered, done } = collectionProgress(collection, moduleTitle);
  const count = createTextElement("span", `${total} ${total === 1 ? "question" : "questions"}${parts.length ? ` · ${parts.length} parts` : ""}`);
  const progress = createTextElement("span", answered ? `${answered}/${total} answered` : "Not started");
  card.type = "button";
  card.className = "set-card";
  head.className = "set-card-head";
  name.className = "set-card-name";
  meta.className = "set-card-meta";
  count.className = "set-card-count";
  progress.className = "set-card-progress";
  head.append(name);
  if (done) {
    card.classList.add("is-done");
    const check = createTextElement("span", "✓");
    check.className = "set-card-check";
    check.setAttribute("aria-label", "Finished");
    head.append(check);
  }
  // The chip sits with the count, not beside the name: real set names are long,
  // and a chip on the first line broke them into short ragged rows.
  const chip = createCollectionChip(collection);
  if (chip) meta.append(chip);
  meta.append(count);
  card.append(head, meta, progress);
  if (answered) {
    const bar = document.createElement("span");
    const fill = document.createElement("span");
    bar.className = "set-card-bar";
    fill.style.width = `${Math.min(100, Math.round(answered / total * 100))}%`;
    bar.append(fill);
    card.append(bar);
  }
  card.addEventListener("click", onOpen);
  return card;
}

function createMixedPracticeCard(total, onOpen) {
  const card = document.createElement("button");
  const head = document.createElement("span");
  const name = createTextElement("span", "Mixed practice");
  const meta = document.createElement("span");
  const count = createTextElement("span", `${total} questions`);
  const hint = createTextElement("span", "Pick the topics you want mixed into one session");
  card.type = "button";
  card.className = "set-card set-card-mixed";
  head.className = "set-card-head";
  name.className = "set-card-name";
  meta.className = "set-card-meta";
  count.className = "set-card-progress";
  hint.className = "set-card-hint";
  head.append(name);
  meta.append(count);
  card.append(head, meta, hint);
  card.addEventListener("click", onOpen);
  return card;
}

function shuffleQuestions(questions) {
  const shuffled = [...questions];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const random = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[random]] = [shuffled[random], shuffled[index]];
  }
  return shuffled;
}

// The Wrong answers set: questions this module's sets asked that the student got
// wrong and has not answered right since. It reads the bank the practice screen
// writes (window.rxWrongAnswers), which keeps working with no network and is
// merged into the account when they are signed in.
function modulePracticeQuestions(groups) {
  return uniqueQuestions(groups.flatMap(group => group.collections.flatMap(collection => collection.questions)))
    .filter(question => question.correctOptionId);
}

function createWrongAnswersCard(groups, moduleTitle, quiz, { onExit, onStart }) {
  const bank = window.rxWrongAnswers;
  if (!bank) return null;
  const byKey = new Map(modulePracticeQuestions(groups).map(question => [questionKey(question), question]));
  const card = document.createElement("button");
  const head = document.createElement("span");
  const name = createTextElement("span", "Wrong answers");
  const meta = document.createElement("span");
  const count = createTextElement("span", "");
  const hint = createTextElement("span", "Questions you have missed in this module. One leaves the list once you answer it right.");
  card.type = "button";
  card.className = "set-card set-card-wrong";
  head.className = "set-card-head";
  name.className = "set-card-name";
  meta.className = "set-card-meta";
  count.className = "set-card-progress";
  hint.className = "set-card-hint";
  head.append(name);
  meta.append(count);
  card.append(head, meta, hint);

  function wrongQuestions() {
    return bank.rows()
      .filter(row => row && row.correct === false && byKey.has(row.key))
      .sort((left, right) => String(right.lastAnsweredAt ?? "").localeCompare(String(left.lastAnsweredAt ?? "")))
      .map(row => byKey.get(row.key));
  }

  function paint() {
    const questions = wrongQuestions();
    card.hidden = questions.length === 0;
    count.textContent = `${questions.length} ${questions.length === 1 ? "question" : "questions"}`;
  }

  card.addEventListener("click", () => {
    const questions = wrongQuestions();
    if (!questions.length) return;
    onStart();
    openModuleQuiz(quiz, `${moduleTitle} · Wrong answers`, questions, onExit, {
      storeKey: `${moduleTitle}|wrong-answers`
    });
  });

  bank.subscribe(paint);
  paint();
  return card;
}

function createMixedPracticeForm(subjects, moduleTitle, quiz, onExit, onStart) {
  const topics = [];
  for (const subject of subjects) {
    for (const collection of subject.collections) {
      topics.push({ subject: subject.title, collection });
    }
  }
  const form = document.createElement("form");
  const message = createTextElement("p", "");
  const start = createTextElement("button", "Start practice");
  const boxes = [];
  form.className = "mixed-form";
  message.className = "study-hint";
  start.type = "submit";
  start.className = "primary-button";

  let currentSubject = "";
  for (const topic of topics) {
    if (topic.subject !== currentSubject) {
      currentSubject = topic.subject;
      const heading = createTextElement("p", topic.subject);
      heading.className = "mixed-subject";
      form.append(heading);
    }
    const label = document.createElement("label");
    const box = document.createElement("input");
    const name = createTextElement("span", topic.collection.topic || topic.collection.name);
    const count = createTextElement("span", `${topic.collection.questions.length}`);
    label.className = "mixed-topic";
    name.className = "mixed-name";
    count.className = "mixed-count";
    box.type = "checkbox";
    box.value = String(boxes.length);
    boxes.push({ box, questions: topic.collection.questions });
    label.append(box, name, count);
    form.append(label);
  }
  form.append(start, message);

  const labelByQuestion = new Map();
  for (const topic of topics) {
    for (const question of topic.collection.questions) {
      if (!labelByQuestion.has(question)) labelByQuestion.set(question, topic.collection.name);
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const picked = boxes.filter(entry => entry.box.checked);
    if (!picked.length) {
      message.textContent = "Tick at least one topic first.";
      return;
    }
    message.textContent = "";
    const pickedQuestions = scorable(picked.flatMap(entry => entry.questions));
    const questions = shuffleQuestions(uniqueQuestions(pickedQuestions));
    const storeKey = mixedStoreKey(moduleTitle, questions);
    migrateMixedAnswers(moduleTitle, pickedQuestions, storeKey);
    onStart();
    openModuleQuiz(quiz, `${moduleTitle} · Mixed practice (${picked.length} ${picked.length === 1 ? "topic" : "topics"})`, questions, onExit, {
      topicOf: question => labelByQuestion.get(question) ?? question.subtopic ?? "NL",
      storeKey
    });
  });

  return form;
}

function displayPracticeList(panel, groups, moduleTitle, quiz, { onExit, onStart }) {
  const subjects = groups.filter(group => group.collections.length);
  const mixedTotal = uniqueQuestions(subjects.flatMap(group => group.collections.flatMap(collection => collection.questions))).length;

  function launch(title, questions, options, push = true) {
    if (push) onStart();
    openModuleQuiz(quiz, title, questions, onExit, options);
  }

  // A part keeps the answers it already saved and the set it belongs to, so a
  // finished part can hand straight on to the next one, and leaving it goes back
  // to the parts rather than out to the module.
  function partOptions(collection, index) {
    const parts = collection.parts ?? [];
    const part = parts[index];
    const nextIndex = parts.findIndex((entry, position) => position > index && scorable(entry.questions).length);
    const options = {
      storeKey: `${moduleTitle}|${collection.key}|${part.key}`,
      summaryTitle: `${part.label} complete`,
      backLabel: "← Back to parts",
      onBack: () => {
        onExit();
        showSet(collection);
      }
    };
    if (nextIndex > -1) {
      const next = parts[nextIndex];
      options.nextPart = {
        label: `Next part: ${next.label}`,
        start: () => launch(
          `${moduleTitle} · ${collection.name} · ${next.label}`,
          scorable(next.questions),
          partOptions(collection, nextIndex),
          false
        )
      };
    }
    return options;
  }

  // The set alone: its parts as boxes, each one showing how far it is and a check
  // when it is finished. Nothing else is on screen, and one tap starts a part.
  function showSet(collection) {
    panel.replaceChildren();
    const parts = collection.parts ?? [];
    const screen = document.createElement("div");
    const back = createTextElement("button", "← All sets");
    const heading = createTextElement("h1", collection.topic || collection.name);
    const meta = createTextElement("p", `${collection.subject ? `${collection.subject} · ` : ""}${parts.length} parts · ${collection.questions.length} questions`);
    const boxes = document.createElement("div");
    screen.className = "set-screen";
    back.type = "button";
    back.className = "set-back";
    heading.className = "set-screen-title";
    meta.className = "set-screen-meta study-hint";
    boxes.className = "part-boxes";
    back.addEventListener("click", showModule);
    parts.forEach((part, index) => {
      const questions = scorable(part.questions);
      const answered = answeredIn(`${moduleTitle}|${collection.key}|${part.key}`, part.questions);
      const done = questions.length > 0 && answered >= questions.length;
      const box = document.createElement("button");
      const top = document.createElement("span");
      const title = createTextElement("span", `${part.label} · ${part.range}`);
      const count = createTextElement("span", `${answered}/${questions.length || part.questions.length}`);
      const foot = document.createElement("span");
      box.type = "button";
      box.className = "part-box";
      top.className = "part-box-top";
      title.className = "part-box-title";
      count.className = "part-box-count";
      foot.className = "part-box-foot";
      foot.append(createTextElement("span", `${questions.length || part.questions.length} questions`));
      top.append(title, count);
      if (done) {
        box.classList.add("is-done");
        const check = createTextElement("span", "✓ Done");
        check.className = "part-box-check";
        foot.append(check);
      }
      box.append(top, foot);
      if (!questions.length) {
        box.disabled = true;
        count.textContent = "No keyed questions";
      } else {
        box.addEventListener("click", () => launch(
          `${moduleTitle} · ${collection.name} · ${part.label}`,
          questions,
          partOptions(collection, index)
        ));
      }
      boxes.append(box);
    });
    screen.append(back, heading, meta, boxes);
    panel.append(screen);
  }

  function showMixed() {
    panel.replaceChildren();
    const screen = document.createElement("div");
    const back = createTextElement("button", "← All sets");
    const heading = createTextElement("h1", "Mixed practice");
    const meta = createTextElement("p", "Pick the topics you want mixed into one session.");
    screen.className = "set-screen";
    back.type = "button";
    back.className = "set-back";
    heading.className = "set-screen-title";
    meta.className = "set-screen-meta study-hint";
    back.addEventListener("click", showModule);
    screen.append(back, heading, meta, createMixedPracticeForm(subjects, moduleTitle, quiz, onExit, onStart));
    panel.append(screen);
  }

  function showModule() {
    panel.replaceChildren();
    if (!subjects.length) {
      panel.textContent = "No MCQs have been posted for this module.";
      return;
    }
    const cards = document.createElement("div");
    cards.className = "set-cards";
    cards.append(createMixedPracticeCard(mixedTotal, showMixed));
    const wrong = createWrongAnswersCard(groups, moduleTitle, quiz, { onExit, onStart });
    if (wrong) cards.append(wrong);
    const labelled = subjects.length > 1;
    for (const group of subjects) {
      if (labelled) {
        const label = createTextElement("p", group.title);
        label.className = "set-cards-label";
        cards.append(label);
      }
      for (const collection of group.collections) {
        cards.append(createSetCard(collection, moduleTitle, () => {
          if (collection.parts) showSet(collection);
          else launch(`${moduleTitle} · ${collection.name}`, scorable(collection.questions), {
            storeKey: `${moduleTitle}|${collection.key}`
          });
        }));
      }
    }
    panel.append(cards);
  }

  showModule();
}

function openModuleQuiz(quiz, moduleTitle, selection, onExit, options = {}) {
  let questions = selection;
  const storeKey = options.storeKey ?? "";
  // Leaving a part goes back to the set's parts, not out to the module: the set
  // screen is where the student was.
  const leave = options.onBack ?? onExit;
  let retrying = false;
  // Coming back to a set picks up where it was left: the answers saved against
  // this row are put back before the first question renders.
  let answers = restoreAnswers(questions, storeKey);
  let feedObserver = null;
  quiz.hidden = false;

  const warning = createTextElement("p", "Answers could not be saved on this device. Leaving this page may lose your changes.");
  warning.className = "quiz-save-warning";
  warning.setAttribute("role", "alert");
  warning.hidden = true;

  function remember() {
    if (!retrying) warning.hidden = writeSavedAnswers(storeKey, snapshotAnswers(answers));
  }

  function button(label, action, className = "segment-button") {
    const control = createTextElement("button", label);
    control.type = "button";
    control.className = className;
    control.addEventListener("click", action);
    return control;
  }

  function disconnectFeed() {
    feedObserver?.disconnect();
    feedObserver = null;
  }

  const back = button(options.backLabel ?? "← Back to module", () => {
    disconnectFeed();
    quiz.hidden = true;
    quiz.replaceChildren();
    leave();
  });

  function openHeading(title) {
    const heading = createTextElement("h1", title);
    heading.tabIndex = -1;
    quiz.replaceChildren(back, heading, warning);
    return heading;
  }

  function isCorrect(question) {
    return Boolean(question.correctOptionId) && question.correctOptionId === answers.get(question);
  }

  function showSummary() {
    disconnectFeed();
    const heading = openHeading(options.summaryTitle ?? "Practice complete");
    const correct = questions.filter(isCorrect).length;
    const incorrect = questions.filter(question => question.correctOptionId && answers.has(question) && !isCorrect(question)).length;
    const answered = questions.filter(question => answers.has(question)).length;
    const skipped = questions.length - answered;
    const unscored = answered - correct - incorrect;
    const card = document.createElement("section");
    card.className = "rx-panel quiz-summary";
    // The score is over what was answered, not over the whole set. Tapping "See
    // results" after one question used to read 0%, which looks like a failed
    // attempt instead of an unfinished one.
    const scoredAnswered = questions.filter(question => question.correctOptionId && answers.has(question)).length;
    const percent = scoredAnswered ? Math.round(correct / scoredAnswered * 100) : null;
    const score = createTextElement("strong", percent === null ? "—" : `${percent}%`);
    score.className = "quiz-score-ring";
    score.style.setProperty("--score", `${percent ?? 0}%`);
    card.append(score);
    card.append(createTextElement("p", moduleTitle));
    const answeredLine = createTextElement("p", `${answered} of ${questions.length} answered`);
    answeredLine.className = "quiz-answered";
    card.append(answeredLine);
    const results = document.createElement("dl");
    results.className = "quiz-results";
    for (const [label, value] of [["Correct", correct], ["Incorrect", incorrect], ["Skipped", skipped], ["Unscored", unscored]]) {
      if (label === "Unscored" && !value) continue;
      const result = document.createElement("div");
      result.append(createTextElement("dt", label), createTextElement("dd", value));
      results.append(result);
    }
    card.append(results);
    const retry = questions.filter(question => question.correctOptionId && answers.has(question) && !isCorrect(question));
    if (retry.length) card.append(button("Retry missed questions", () => restart(retry, true), "primary-button"));
    if (options.nextPart) card.append(button(options.nextPart.label, () => options.nextPart.start(), "primary-button"));
    card.append(button("Practice again", () => restart(selection)));
    if (options.onBack) card.append(button("Back to the parts", leave));
    quiz.append(card);
    heading.focus();
  }

  function restart(nextQuestions, isRetry = false) {
    questions = nextQuestions;
    answers = new Map();
    // Retries are a separate drill. Only an explicit full restart resets the saved set.
    retrying = isRetry;
    remember();
    showFeed();
  }

  function showFeed() {
    disconnectFeed();

    const heading = openHeading("MCQ practice");
    const top = document.createElement("div");
    top.className = "quiz-top";
    top.append(createTextElement("span", moduleTitle), button("See results", showSummary));

    const bar = document.createElement("div");
    bar.className = "mcq-feed-bar";
    const count = createTextElement("span", `${answers.size} of ${questions.length} answered`);
    count.className = "mcq-feed-count";
    const progress = document.createElement("progress");
    progress.max = questions.length;
    setProgressValue(progress, Math.min(answers.size, questions.length));
    progress.setAttribute("aria-label", "Questions answered");
    bar.append(count, progress);

    const feed = document.createElement("div");
    feed.className = "mcq-feed";
    const sentinel = document.createElement("div");
    sentinel.className = "mcq-feed-sentinel";
    sentinel.setAttribute("aria-hidden", "true");

    let rendered = 0;

    function createFeedCard(question, index) {
      const card = renderQuestion(question, index, {
        instant: true,
        answer: answers.get(question),
        onAnswer(value) {
          answers.set(question, value);
          setProgressValue(progress, answers.size);
          count.textContent = `${answers.size} of ${questions.length} answered`;
          remember();
          // The device keeps this at once; the account catches up behind it.
          window.rxWrongAnswers?.record({
            question,
            correct: Boolean(question.correctOptionId) && value === question.correctOptionId,
            semester: getSelectedSemester(),
            setKey: storeKey,
            setName: moduleTitle
          });
        }
      });

      if (options.topicOf) {
        const topic = createTextElement("p", options.topicOf(question));
        topic.className = "mcq-feed-topic";
        const prompt = card.querySelector(".mcq-prompt");
        if (prompt) prompt.after(topic);
        else card.prepend(topic);
      }

      return card;
    }

    function renderChunk() {
      const chunk = questions.slice(rendered, rendered + FEED_CHUNK);
      for (const question of chunk) {
        feed.append(createFeedCard(question, rendered));
        rendered += 1;
      }

      if (rendered >= questions.length) {
        disconnectFeed();
        sentinel.remove();
      }
    }

    bar.append(warning);
    quiz.append(top, bar, feed, sentinel);
    renderChunk();

    if (rendered < questions.length && typeof IntersectionObserver === "function") {
      feedObserver = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) renderChunk();
      }, { rootMargin: "800px 0px" });
      feedObserver.observe(sentinel);
    } else {
      while (rendered < questions.length) renderChunk();
    }

    heading.focus();
  }

  showFeed();
}
