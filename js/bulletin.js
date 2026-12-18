function externalLink(url, label, className) {
  const link = document.createElement("a");
  link.className = className;
  try {
    const target = new URL(url);
    if (target.protocol !== "https:") return document.createTextNode(label);
    link.href = target.href;
  } catch { return document.createTextNode(label); }
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = label;
  return link;
}

// A Drive file opens in the preview dialog; anything else (a folder, a Telegram
// post) keeps the plain new-tab link.
function sourceLink(url, label, className) {
  const link = externalLink(url, label, className);
  if (!(link instanceof HTMLAnchorElement) || !driveFileId(url)) return link;
  link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openSourcePreview(url, label);
  });
  return link;
}

function renderBulletinTopic(topic, store, menu) {
  const item = document.createElement("li");
  const row = document.createElement("div");
  const text = document.createElement("div");
  const label = document.createElement("label");
  const title = document.createElement("span");
  const note = document.createElement("p");
  const links = document.createElement("div");

  item.className = "news-topic";
  row.className = "news-topic-row";
  text.className = "news-topic-text";
  label.className = "news-entry-head news-topic-head";
  title.className = "topic-title";
  title.textContent = topic.title;
  label.append(createCompletionCheckbox("topic", topic.id, topic.title, store), title);
  text.append(label);
  const exam = { midterm: "Midterm", final: "Final", both: "Midterm & final" }[topic.examScope];
  if (topic.note || exam) {
    note.className = "topic-note";
    note.textContent = [exam, topic.note].filter(Boolean).join(" · ");
    text.append(note);
  }

  links.className = "topic-links";
  const sheetLabel = topic.sheetLabel || "Lecture";
  if (topic.sheetUrl) links.append(sourceLink(topic.sheetUrl, sheetLabel, "topic-link"));
  if (topic.audioUrl) links.append(sourceLink(topic.audioUrl, "Audio", "topic-link"));
  if (topic.telegramUrl) links.append(sourceLink(topic.telegramUrl, "Telegram", "topic-link"));

  row.append(text);
  if (links.childElementCount) row.append(links);
  if (menu) row.append(menu);
  item.append(row);
  return item;
}

function renderBulletinItem(entry, store, controls, kind = "news") {
  const item = document.createElement("li");
  const label = document.createElement("label");
  const checkbox = document.createElement("input");
  const title = document.createElement("span");

  item.className = "news-entry";
  label.className = "news-entry-head";
  checkbox.type = "checkbox";
  checkbox.checked = store.ids.has(entry.id);
  checkbox.dataset[kind + "Id"] = entry.id;
  title.className = "news-entry-title";
  title.textContent = entry.title;
  label.append(checkbox, title);
  item.append(label);

  if (entry.body) {
    const body = document.createElement("p");
    body.className = "news-entry-body";
    body.textContent = entry.body;
    item.append(body);
  }
  if (entry.linkUrl) {
    item.append(externalLink(entry.linkUrl, entry.linkLabel ?? "Open", "news-entry-link"));
  }

  checkbox.addEventListener("change", () => {
    const panel = item.closest(".update-panel");
    const index = [...item.parentElement.children].indexOf(item);
    const list = item.parentElement;
    store.set(entry.id, checkbox.checked);
    if (panel && !item.isConnected) {
      const boxes = list.querySelectorAll("input[type=checkbox]");
      (boxes[Math.min(index, boxes.length - 1)] || panel.querySelector("summary")).focus();
    }
  });

  if (controls) item.append(controls);
  return item;
}
