// Icons for topic links. Drawn inline, not
// loaded from a file: his logos arrived as JPEGs with a white background, which
// would sit in the row as a white box in night mode. These keep their own
// colours in both themes, so nothing needs a second copy per theme.
const TOPIC_ICONS = {
  lecture: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/></svg>',
  audio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 16v-4a9 9 0 0 1 18 0v4M3 13h4v8H5q-2 0-2-2zM21 13h-4v8h2q2 0 2-2z"/></svg>',
  drive: `<svg viewBox="0 0 87.3 78" aria-hidden="true" focusable="false">
    <path fill="#0066da" d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z"/>
    <path fill="#00ac47" d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z"/>
    <path fill="#ea4335" d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z"/>
    <path fill="#00832d" d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z"/>
    <path fill="#2684fc" d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z"/>
    <path fill="#ffba00" d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z"/>
  </svg>`,
  telegram: `<svg viewBox="0 0 240 240" aria-hidden="true" focusable="false">
    <circle cx="120" cy="120" r="120" fill="#229ed9"/>
    <path fill="#c8daea" d="M81.229 128.772l14.237 39.406s1.78 3.687 3.686 3.687 30.255-29.492 30.255-29.492l31.525-60.89L81.737 118.6z"/>
    <path fill="#a9c6d8" d="M100.106 138.878l-2.733 29.046s-1.144 8.9 7.754 0 17.415-15.763 17.415-15.763"/>
    <path fill="#fff" d="M81.486 130.178 52.2 120.636s-3.5-1.42-2.373-4.64c.232-.664.7-1.229 2.1-2.2 6.489-4.523 120.106-45.36 120.106-45.36s3.208-1.081 5.1-.362a2.766 2.766 0 0 1 1.885 2.055 9.357 9.357 0 0 1 .254 2.585c-.009.752-.1 1.449-.169 2.542-.692 11.165-21.4 94.493-21.4 94.493s-1.239 4.876-5.678 5.043a8.13 8.13 0 0 1-4.025-.349c-8.711-7.493-38.819-27.727-45.472-32.177a1.27 1.27 0 0 1-.546-.9c-.093-.469.417-1.05.417-1.05s52.426-46.6 53.821-51.492c.108-.379-.3-.566-.848-.4-3.482 1.281-63.844 39.4-70.506 43.607a3.21 3.21 0 0 1-1.647.36z"/>
  </svg>`,
  youtube: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <rect x="1" y="4.5" width="22" height="15" rx="4.5" fill="#ff0033"/>
    <path fill="#fff" d="M9.6 15.6V8.4l6.6 3.6z"/>
  </svg>`,
  sharepoint: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <rect x="2" y="3" width="20" height="18" rx="3" fill="#036c70"/>
    <path fill="#fff" d="M14.8 9.1c-.5-.5-1.3-.8-2.3-.8-1.9 0-3.2 1.1-3.2 2.7 0 1.5 1 2.2 2.7 2.7 1.3.4 1.7.7 1.7 1.2 0 .5-.5.8-1.2.8-.8 0-1.6-.3-2.2-.8l-.9 1.4c.8.6 1.9 1 3.1 1 1.9 0 3.3-1 3.3-2.6 0-1.5-.9-2.2-2.8-2.8-1.2-.4-1.6-.6-1.6-1.1 0-.4.4-.7 1.1-.7.7 0 1.4.2 1.9.6z"/>
  </svg>`,
  note: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M5 3.5h14v11.5l-5 5H5z"/><path d="M19 15h-5v5"/><path d="M8.5 8.5h7M8.5 12h4.5"/>
  </svg>`,
  link: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M10 13a5 5 0 0 0 7 .5l3.5-3.5a5 5 0 0 0-7-7L11.5 5m1 6a5 5 0 0 0-7-.5L2 14a5 5 0 0 0 7 7l2-2"/>
  </svg>`
};

// The chip keeps its word and gains the mark, so "Book" still says what the
// file is while the triangle says where it lives.
function topicIcon(name) {
  const icon = document.createElement("span");
  icon.className = "topic-link-icon";
  icon.innerHTML = TOPIC_ICONS[name];
  return icon;
}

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
function sourceLink(url, label, className, resourceIcon) {
  const link = externalLink(url, label, className);
  if (!(link instanceof HTMLAnchorElement)) return null;
  const host = link.hostname;
  const icon = ["drive.google.com", "docs.google.com"].includes(host) ? "drive"
    : ["t.me", "telegram.me", "telegram.org"].includes(host) ? "telegram"
      : ["youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"].includes(host) ? "youtube"
        : (host === "sharepoint.com" || host.endsWith(".sharepoint.com") || host === "1drv.ms") ? "sharepoint"
          : resourceIcon || "link";
  link.prepend(topicIcon(icon));
  if (resourceIcon) link.title = label + " · " + link.hostname;
  if (!driveFileId(link.href)) return link;
  link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openSourcePreview(link.href, label);
  });
  return link;
}

// A topic can carry several videos. One video stays a plain chip; two or more
// fold into one chip that opens the list, so a row never turns into a wall of
// "Video" chips.
function videoListLabel(entry, index) {
  const label = String(entry.label ?? "").trim();
  if (label) return label;
  return /\/playlist\?/.test(entry.url) ? "Playlist" : `Video ${index + 1}`;
}

function closeVideoLists(keep) {
  for (const list of document.querySelectorAll(".topic-video-list")) {
    if (list === keep || list.hidden) continue;
    list.hidden = true;
    document.getElementById(list.dataset.chip ?? "")?.setAttribute("aria-expanded", "false");
  }
}

document.addEventListener("click", (event) => {
  if (!event.target.closest?.(".topic-link-videos")) closeVideoLists();
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  for (const list of document.querySelectorAll(".topic-video-list")) {
    if (list.hidden) continue;
    closeVideoLists();
    document.getElementById(list.dataset.chip ?? "")?.focus();
    return;
  }
});

// The chip counts the videos and opens them: one line each, in the order the
// row stores them, every line opening on YouTube.
function buildVideoList(topic, videos) {
  const stem = "topic-videos-" + String(topic.id ?? "topic").replace(/[^A-Za-z0-9_-]/g, "");
  const chip = document.createElement("button");
  chip.type = "button";
  chip.id = stem + "-chip";
  chip.className = "topic-link topic-link-videos";
  chip.setAttribute("aria-expanded", "false");
  chip.setAttribute("aria-controls", stem);
  chip.setAttribute("aria-label", `${videos.length} videos for ${topic.title}`);
  chip.append(topicIcon("youtube"), document.createTextNode(`${videos.length} videos`));

  const list = document.createElement("ul");
  list.className = "topic-video-list";
  list.id = stem;
  list.dataset.chip = chip.id;
  list.hidden = true;
  videos.forEach((entry, index) => {
    const line = document.createElement("li");
    const link = externalLink(entry.url, videoListLabel(entry, index), "topic-video");
    if (!(link instanceof HTMLAnchorElement)) return;
    link.prepend(topicIcon("youtube"));
    link.setAttribute("aria-label", `${videoListLabel(entry, index)} for ${topic.title}`);
    line.append(link);
    list.append(line);
  });

  chip.addEventListener("click", () => {
    const opening = list.hidden;
    closeVideoLists(list);
    list.hidden = !opening;
    chip.setAttribute("aria-expanded", String(opening));
  });
  return { chip, list };
}

function topicExamLabel(scope) {
  return { midterm: "Midterm", final: "Final", both: "Midterm & final" }[scope];
}

function renderBulletinTopic(topic, store, menu, sharedExam, sectionTitle) {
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
  if (topic.status === "upcoming") {
    item.classList.add("next-lecture");
    item.dataset.topicId = topic.id;
    const badge = document.createElement("span");
    badge.className = "next-lecture-label";
    badge.textContent = "Next lecture";
    if (topic.lectureDate) {
      const date = document.createElement("time");
      date.dateTime = topic.lectureDate;
      date.textContent = new Date(topic.lectureDate + "T12:00:00").toLocaleDateString("en-GB", {
        day: "numeric", month: "short", year: "numeric"
      });
      badge.append(" · ", date);
    }
    text.append(badge);
  } else {
    label.append(createCompletionCheckbox("topic", topic.id, topic.title, store));
  }
  label.append(title);
  text.append(label);
  const exam = !sharedExam && topicExamLabel(topic.examScope);
  const parts = (topic.note || "").split(/\s*·\s*/);
  if (parts[0].toLowerCase() === sectionTitle.toLowerCase()) parts.shift();
  const kind = parts.at(-1)?.toLowerCase();
  const format = kind === "lecture pdf" ? "PDF" : kind === "lecture slides" ? "Slides" : "";
  if (format && (topic.telegramSheetUrl || (topic.sheetUrl && !topic.sheetLabel))) parts.pop();
  const description = parts.join(" · ").replace(/^lecture (\d)/, "Lecture $1");
  if (description || exam) {
    note.className = "topic-note";
    note.textContent = [exam, description].filter(Boolean).join(" · ");
    text.append(note);
  }

  links.className = "topic-links";
  const entries = topicLinks(topic);
  const videos = entries.filter(entry => entry.kind === "youtube");
  const grouped = videos.length > 1 ? buildVideoList(topic, videos) : null;
  let videosPlaced = false;
  // One button per link the topic carries, in the order they were added. The
  // kind decides the mark; the words stay what the file is. Several videos fold
  // into the one chip that opens their list.
  for (const entry of entries) {
    if (entry.kind === "youtube" && grouped) {
      if (!videosPlaced) {
        links.append(grouped.chip);
        videosPlaced = true;
      }
      continue;
    }
    const recording = entry.kind !== "youtube" && /^audio$/i.test(entry.label ?? "");
    const label = entry.label || (entry.kind === "youtube" ? "Video" : format || "Lecture");
    const link = sourceLink(entry.url, label, "topic-link" + (recording ? " topic-link-audio" : ""),
      entry.kind === "drive" ? (recording ? "audio" : "lecture") : entry.kind);
    if (!link) continue;
    if (recording) {
      link.setAttribute("aria-label", `${driveFileId(link.href) ? "Play" : "Open"} the ${topic.title} recording`);
    } else if (entry.kind === "telegram") {
      link.setAttribute("aria-label", link.textContent.trim() + " on Telegram for " + topic.title);
    } else if (entry.kind === "youtube") {
      link.setAttribute("aria-label", "Watch " + topic.title + " on YouTube");
    }
    links.append(link);
  }

  row.append(text);
  if (links.childElementCount) row.append(links);
  if (menu) row.append(menu);
  item.append(row);
  if (grouped) item.append(grouped.list);
  return item;
}

// A push can group several topics. Reveal the first match without checking it.
function revealBulletinItems(root, ids, kind) {
  if (!ids.size) return false;
  const matches = [...root.querySelectorAll("[data-" + kind + "-id]")]
    .filter(box => ids.has(box.dataset[kind + "Id"]));
  if (!matches.length) return false;
  const first = matches[0].closest("li");
  const details = first.closest("details");
  if (details) details.open = true;
  first.scrollIntoView({ block: "center" });
  for (const box of matches) {
    box.closest("li").animate?.(
      [{ backgroundColor: "rgba(245, 180, 40, .35)" }, { backgroundColor: "transparent" }],
      { duration: 3000, easing: "ease-in" }
    );
  }
  return true;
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
