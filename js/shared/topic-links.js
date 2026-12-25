// One typed entry per topic link. The kind decides the button a student sees,
// the URL is stored in one canonical shape, and the host allowlist is what
// stops an admin storing a link that points anywhere else.
//
// Stored as news_topics.links (jsonb array of {kind, url, label}). The four
// older columns stay for a build that predates this file; see topicToRow.
const TOPIC_LINK_KINDS = ["drive", "telegram", "youtube", "sharepoint"];

// A leading dot means "this host and its own subdomains", which is how every
// university's SharePoint sits.
const TOPIC_LINK_HOSTS = {
  drive: ["drive.google.com", "docs.google.com"],
  telegram: ["t.me", "telegram.me", "telegram.org"],
  youtube: ["youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"],
  sharepoint: ["sharepoint.com", ".sharepoint.com", "1drv.ms"]
};

const TOPIC_LINK_NAMES = { drive: "Drive", telegram: "Telegram", youtube: "YouTube", sharepoint: "SharePoint" };

function topicLinkHostAllowed(kind, host) {
  return (TOPIC_LINK_HOSTS[kind] ?? []).some(allowed =>
    allowed.startsWith(".") ? host.endsWith(allowed) || host === allowed.slice(1) : host === allowed);
}

function topicLinkKind(value) {
  const kind = String(value ?? "").trim().toLowerCase();
  return TOPIC_LINK_KINDS.includes(kind) ? kind : "";
}

// Only the shapes that carry a video id. A channel, a playlist or a search
// page is a valid YouTube URL but not something this button can open.
function youtubeVideoId(url) {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (host === "youtu.be") return url.pathname.slice(1).split("/")[0];
  if (url.pathname === "/watch") return url.searchParams.get("v") ?? "";
  const match = url.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/);
  return match ? match[1] : "";
}

// A playlist is a link this row can carry too: the class files whole
// explanation sets (Dr. Wahdan's surgery playlist, the shock playlist) beside
// the single videos. Only the list id is kept, so a shared "&si=" or "&pp="
// tail cannot follow the link into the page.
function youtubePlaylistId(url) {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (!["youtube.com", "m.youtube.com", "music.youtube.com"].includes(host)) return "";
  if (url.pathname !== "/playlist") return "";
  const id = url.searchParams.get("list") ?? "";
  return /^[A-Za-z0-9_-]{12,}$/.test(id) ? id : "";
}

// Returns {kind, url, label} or {error}. Never returns a URL it has not built
// itself, so a pasted link cannot carry a scheme, a port or a host the kind
// does not own.
function canonicalTopicLink(kind, raw, label = "") {
  const name = TOPIC_LINK_NAMES[kind];
  if (!name) return { error: "Pick a link type." };
  let text = String(raw ?? "").trim();
  if (!text) return { error: `Paste the ${name} link.` };
  // A pasted "youtu.be/..." is a link with the scheme left off.
  if (!/^[a-z][a-z0-9+.-]*:/i.test(text)) text = "https://" + text;
  let url;
  try {
    url = new URL(text);
  } catch {
    return { error: `That is not a ${name} link.` };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { error: "Links have to start with https." };
  }
  if (url.username || url.password || (url.port && url.port !== "443")) {
    return { error: "That is not a plain web link." };
  }
  url.protocol = "https:";
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (!topicLinkHostAllowed(kind, host)) {
    const first = TOPIC_LINK_HOSTS[kind][0].replace(/^\./, "");
    return { error: `That is not a ${name} link. ${name} links start with ${first}.` };
  }
  const clean = String(label ?? "").trim().slice(0, 40);
  if (kind === "youtube") {
    const id = youtubeVideoId(url);
    if (/^[A-Za-z0-9_-]{11}$/.test(id)) {
      return { kind, url: `https://www.youtube.com/watch?v=${id}`, ...(clean && { label: clean }) };
    }
    const list = youtubePlaylistId(url);
    if (list) return { kind, url: `https://www.youtube.com/playlist?list=${list}`, ...(clean && { label: clean }) };
    return { error: "That YouTube link has no video or playlist in it. Open the video and copy its address." };
  }
  if (kind === "telegram") {
    const path = url.pathname.replace(/\/+$/, "");
    if (!path || path === "/") {
      return { error: "That Telegram link has no channel or post in it." };
    }
    return { kind, url: `https://t.me${path}`, ...(clean && { label: clean }) };
  }
  // SharePoint keeps its query: the personal and sharing links carry the file
  // in it, so dropping anything there would break the link.
  if (kind === "sharepoint") {
    const search = url.searchParams.toString();
    return { kind, url: `https://${url.hostname}${url.pathname}${search ? "?" + search : ""}`, ...(clean && { label: clean }) };
  }
  // Drive: drop the share-tracking parameter, keep everything that identifies
  // the file, resourcekey included, because a file shared that way needs it.
  for (const key of [...url.searchParams.keys()]) {
    if (key === "usp" || key.startsWith("utm_")) url.searchParams.delete(key);
  }
  const search = url.searchParams.toString();
  return {
    kind,
    url: `https://${url.hostname}${url.pathname}${search ? "?" + search : ""}`,
    ...(clean && { label: clean })
  };
}

// The kind a pasted address belongs to, decided by its host alone. The admin
// form uses it to put a link in the box that owns it, whatever box it was
// pasted into. Empty when no link type owns that host.
function topicLinkKindOfUrl(raw) {
  const text = String(raw ?? "").trim();
  if (!text || /\s/.test(text)) return "";
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : "https://" + text;
  let url;
  try {
    url = new URL(withScheme);
  } catch {
    return "";
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return "";
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  return TOPIC_LINK_KINDS.find(kind => topicLinkHostAllowed(kind, host)) ?? "";
}

// Stored entries, cleaned without being judged: a link that was saved before
// the allowlist existed still has to render for the student who has it.
function topicLinksNormalise(list) {
  if (!Array.isArray(list)) return [];
  const links = [];
  const seen = new Set();
  for (const entry of list) {
    if (!entry || typeof entry !== "object") continue;
    const kind = topicLinkKind(entry.kind);
    const url = String(entry.url ?? "").trim();
    if (!kind || !/^https?:\/\//i.test(url) || seen.has(url)) continue;
    seen.add(url);
    const label = String(entry.label ?? "").trim();
    links.push({ kind, url, ...(label && { label }) });
  }
  return links;
}

// The four columns a topic carried before links had a kind. 201-era rows put
// Telegram posts in the Drive fields and a YouTube video in the audio field,
// so the host decides the kind, not the column.
function topicLinksFromLegacy(topic) {
  const telegramHost = /^https?:\/\/(?:www\.)?(?:t\.me|telegram\.me|telegram\.org)\//i;
  const youtubeHost = /^https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\//i;
  const sharepointHost = /^https?:\/\/(?:[a-z0-9-]+\.)?sharepoint\.com\/|^https?:\/\/1drv\.ms\//i;
  const kindOf = url => (telegramHost.test(url) ? "telegram"
    : youtubeHost.test(url) ? "youtube"
      : sharepointHost.test(url) ? "sharepoint" : "drive");
  // The order the row has always shown them in: slides, the Telegram post,
  // then the recordings.
  const source = [
    [topic.sheetUrl, topic.sheetLabel ?? ""],
    [topic.telegramSheetUrl, ""],
    [topic.audioUrl, "Audio"],
    [topic.telegramUrl, "Audio"]
  ];
  const links = [];
  const seen = new Set();
  for (const [url, label] of source) {
    const text = String(url ?? "").trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    const kind = kindOf(text);
    // "Audio" is the only word the old columns could give a recording, and it
    // is the wrong word for a video.
    const name = kind === "youtube" && label === "Audio" ? "" : label;
    links.push({ kind, url: text, ...(name && { label: name }) });
  }
  return links;
}

// What the page renders: the typed list, plus anything the older columns hold
// that the typed list does not, so no link that worked before disappears.
function topicLinks(topic) {
  // A new topic has nothing stored yet, and the form asks for its rows before
  // the topic exists. No topic means no links, not a crash.
  if (!topic) return [];
  const links = topicLinksNormalise(topic.links);
  const seen = new Set(links.map(link => link.url));
  for (const link of topicLinksFromLegacy(topic)) {
    if (seen.has(link.url)) continue;
    seen.add(link.url);
    links.push(link);
  }
  return links;
}

// The six boxes the admin form shows, in the order the row shows its buttons.
const TOPIC_LINK_SLOTS = ["driveLecture", "telegramLecture", "driveAudio", "telegramAudio", "youtube", "sharepoint"];

// Splits a topic's links into those boxes. A recording is the link whose name
// is "Audio", which is the word the old columns gave them. Anything that fits
// no box comes back as an extra, so a save never drops a link the form cannot
// show.
function topicLinkSlots(topic) {
  const rest = topicLinks(topic);
  const take = (kind, audio) => {
    const index = rest.findIndex(link => link.kind === kind && /^audio$/i.test(link.label ?? "") === audio);
    return index === -1 ? null : rest.splice(index, 1)[0];
  };
  // A topic can carry several videos, so that slot is a list in the order the
  // row holds them, not a single link.
  const takeAll = kind => {
    const taken = rest.filter(link => link.kind === kind);
    for (const link of taken) rest.splice(rest.indexOf(link), 1);
    return taken;
  };
  const slots = {
    driveLecture: take("drive", false),
    driveAudio: take("drive", true),
    telegramLecture: take("telegram", false),
    telegramAudio: take("telegram", true),
    youtube: takeAll("youtube"),
    sharepoint: take("sharepoint", false) || take("sharepoint", true)
  };
  return { slots, extras: rest };
}

function topicLinksFromSlots(slots, extras = []) {
  const links = [];
  for (const key of TOPIC_LINK_SLOTS) {
    const slot = slots[key];
    if (Array.isArray(slot)) {
      for (const link of slot) if (link) links.push(link);
      continue;
    }
    if (slot) links.push(slot);
  }
  for (const link of extras) {
    if (!links.some(kept => kept.url === link.url)) links.push(link);
  }
  return links;
}
