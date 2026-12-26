import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const app = vm.createContext({ window: {}, document: { addEventListener() {} }, URL });
for (const file of ["shared/topic-links", "news/news-store"]) {
  vm.runInContext(readFileSync(new URL("../js/" + file + ".js", import.meta.url), "utf8"), app);
}

const canon = (kind, raw, label) => app.canonicalTopicLink(kind, raw, label);
// Values built inside the sandbox carry its own Array prototype, so compare
// them as plain JSON.
const plain = value => JSON.parse(JSON.stringify(value));

test("every YouTube shape becomes one watch address", () => {
  const watch = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
  for (const raw of [
    "https://youtu.be/dQw4w9WgXcQ",
    "youtu.be/dQw4w9WgXcQ",
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s&list=PL123",
    "https://m.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://music.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://www.youtube.com/shorts/dQw4w9WgXcQ",
    "https://www.youtube.com/embed/dQw4w9WgXcQ",
    "http://youtube.com/watch?v=dQw4w9WgXcQ",
    "  https://youtu.be/dQw4w9WgXcQ  "
  ]) {
    assert.deepEqual(plain({ ...canon("youtube", raw) }), { kind: "youtube", url: watch }, raw);
  }
});

test("a YouTube address with no video is refused", () => {
  for (const raw of [
    "https://www.youtube.com/@rxflowlessons",
    "https://www.youtube.com/playlist?list=",
    "https://www.youtube.com/watch?v=short",
    "https://vimeo.com/123456",
    "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ"
  ]) {
    assert.ok(canon("youtube", raw).error, raw);
  }
});

test("only http and https get through, and only on the kind's own hosts", () => {
  assert.ok(canon("drive", "javascript:alert(1)").error);
  assert.ok(canon("drive", "data:text/html,hi").error);
  assert.ok(canon("drive", "https://example.com/file/d/1").error);
  assert.ok(canon("telegram", "https://drive.google.com/file/d/1").error);
  assert.ok(canon("drive", "https://drive.google.com@evil.example/file/d/1").error);
  assert.ok(canon("drive", "https://drive.google.com:8443/file/d/1").error);
  assert.ok(canon("", "https://drive.google.com/file/d/1").error);
  assert.ok(canon("youtube", "").error);
});

test("Drive and Telegram keep what identifies the file and drop the tracking", () => {
  assert.deepEqual(plain({ ...canon("drive", "https://docs.google.com/presentation/d/1AbC/edit?usp=sharing") }),
    { kind: "drive", url: "https://docs.google.com/presentation/d/1AbC/edit" });
  assert.deepEqual(plain({ ...canon("drive", "https://drive.google.com/file/d/1XyZ/view?resourcekey=0-abc&utm_source=chat") }),
    { kind: "drive", url: "https://drive.google.com/file/d/1XyZ/view?resourcekey=0-abc" });
  assert.deepEqual(plain({ ...canon("telegram", "https://telegram.me/rxflowinfographics/266?single") }),
    { kind: "telegram", url: "https://t.me/rxflowinfographics/266" });
  assert.deepEqual(plain({ ...canon("telegram", "t.me/+AbCdEf123/") }),
    { kind: "telegram", url: "https://t.me/+AbCdEf123" });
  assert.ok(canon("telegram", "https://t.me/").error);
});

test("a playlist is a link this row can carry, with only its list id", () => {
  const list = "PL9sl5svK5YJsKJn3GBSAwouOZWyDTSRMX";
  for (const raw of [
    `https://youtube.com/playlist?list=${list}&si=kW-SsUQ3FQOqCafT`,
    `https://www.youtube.com/playlist?list=${list}`,
    `https://m.youtube.com/playlist?list=${list}&pp=iAQB`
  ]) {
    assert.deepEqual(plain({ ...canon("youtube", raw) }),
      { kind: "youtube", url: `https://www.youtube.com/playlist?list=${list}` }, raw);
  }
  assert.equal(canon("youtube", `https://www.youtube.com/playlist?list=${list}`, "Playlist").label, "Playlist");
  assert.ok(canon("youtube", "https://www.youtube.com/playlist?list=short").error);
});

test("several videos keep their order through the form and back", () => {
  const topic = {
    links: [
      { kind: "drive", url: "https://drive.google.com/file/d/1A/view", label: "Slides" },
      { kind: "drive", url: "https://drive.google.com/file/d/1B/view", label: "Audio" },
      { kind: "youtube", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", label: "Pulse" },
      { kind: "youtube", url: "https://www.youtube.com/watch?v=aaaaaaaaaaa", label: "Peripheral pulsations" },
      { kind: "youtube", url: "https://www.youtube.com/playlist?list=PL9sl5svK5YJsKJn3GBSAwouOZWyDTSRMX", label: "Playlist" }
    ]
  };
  const { slots, extras } = app.topicLinkSlots(topic);
  assert.deepEqual(plain(extras), []);
  assert.deepEqual(plain(slots.youtube.map(link => link.label)), ["Pulse", "Peripheral pulsations", "Playlist"]);
  const back = plain(app.topicLinksFromSlots(slots, extras));
  assert.deepEqual(back.map(link => link.kind), ["drive", "drive", "youtube", "youtube", "youtube"]);
  assert.deepEqual(back.slice(2).map(link => link.label), ["Pulse", "Peripheral pulsations", "Playlist"]);
});

test("a name is kept, trimmed, and capped", () => {
  assert.equal(canon("youtube", "youtu.be/dQw4w9WgXcQ", "  Shock  ").label, "Shock");
  assert.equal(canon("youtube", "youtu.be/dQw4w9WgXcQ", "x".repeat(80)).label.length, 40);
  assert.equal("label" in canon("youtube", "youtu.be/dQw4w9WgXcQ"), false);
});

test("the older columns still produce links, in the order the row showed them", () => {
  const topic = {
    sheetUrl: "https://docs.google.com/presentation/d/1Slides/edit", sheetLabel: "Slides",
    audioUrl: "https://drive.google.com/file/d/1Audio/view",
    telegramSheetUrl: "https://t.me/rxflowinfographics/266",
    telegramUrl: "https://t.me/rxflowinfographics/267"
  };
  assert.deepEqual(plain(app.topicLinks(topic).map(link => [link.kind, link.label ?? ""])), [
    ["drive", "Slides"], ["telegram", ""], ["drive", "Audio"], ["telegram", "Audio"]
  ]);
});

test("201-era rows that put Telegram posts in the Drive columns are read by host", () => {
  const links = app.topicLinks({ sheetUrl: "https://t.me/rxflowinfographics/12", audioUrl: "https://t.me/rxflowinfographics/13" });
  assert.deepEqual(plain(links.map(link => link.kind)), ["telegram", "telegram"]);
});

test("a YouTube address in an old column is a video, not a recording", () => {
  const links = plain(app.topicLinks({
    audioUrl: "https://youtu.be/54Hs-pQ4peM?si=llMN2SdgWknTG8Jk",
    telegramUrl: "https://mustedueg.sharepoint.com/:v:/s/x/IQDH"
  }));
  assert.deepEqual(links[0], { kind: "youtube", url: "https://youtu.be/54Hs-pQ4peM?si=llMN2SdgWknTG8Jk" });
  assert.deepEqual(links[1], { kind: "sharepoint", url: "https://mustedueg.sharepoint.com/:v:/s/x/IQDH", label: "Audio" });
  const sheet = plain(app.topicLinks({ sheetUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", sheetLabel: "Slides" }));
  assert.deepEqual(sheet[0], { kind: "youtube", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", label: "Slides" });
});

test("a SharePoint recording is its own type, on any tenant", () => {
  for (const raw of [
    "https://mustedueg.sharepoint.com/:v:/s/fall2027-2039-cvs201/IQDH4u_aHi",
    "https://1drv.ms/v/s!AbC123",
    "mustedueg.sharepoint.com/:v:/s/x/IQAFXGQ",
    "https://contoso.sharepoint.com/sites/x/Shared%20Documents/a.mp4?e=abc"
  ]) {
    const out = canon("sharepoint", raw);
    assert.equal(out.error, undefined, raw);
    assert.equal(out.kind, "sharepoint");
    assert.ok(out.url.startsWith("https://"), raw);
  }
  assert.equal(canon("sharepoint", "https://mustedueg.sharepoint.com/:v:/g/personal/200057470_must_edu/IQ?e=AbC").url,
    "https://mustedueg.sharepoint.com/:v:/g/personal/200057470_must_edu/IQ?e=AbC");
  for (const raw of ["https://example.com/x", "https://sharepoint.com.evil.example/x", "https://notsharepoint.com/x"]) {
    assert.ok(canon("sharepoint", raw).error, raw);
  }
  assert.ok(canon("drive", "https://mustedueg.sharepoint.com/x").error);
});

test("the form boxes take the four old columns and the two plain links", () => {
  const topic = {
    links: [
      { kind: "drive", url: "https://docs.google.com/presentation/d/1A/edit", label: "Slides" },
      { kind: "telegram", url: "https://t.me/rxflowinfographics/266" },
      { kind: "drive", url: "https://drive.google.com/file/d/1B/view", label: "Audio" },
      { kind: "telegram", url: "https://t.me/rxflowinfographics/267", label: "Audio" },
      { kind: "youtube", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
      { kind: "sharepoint", url: "https://mustedueg.sharepoint.com/:v:/s/x/IQ", label: "Audio" }
    ]
  };
  const { slots, extras } = app.topicLinkSlots(topic);
  assert.deepEqual(plain(extras), []);
  assert.equal(slots.driveLecture.url, "https://docs.google.com/presentation/d/1A/edit");
  assert.equal(slots.driveLecture.label, "Slides");
  assert.equal(slots.driveAudio.url, "https://drive.google.com/file/d/1B/view");
  assert.equal(slots.telegramLecture.url, "https://t.me/rxflowinfographics/266");
  assert.equal(slots.telegramAudio.url, "https://t.me/rxflowinfographics/267");
  assert.equal(slots.youtube.length, 1);
  assert.equal(slots.youtube[0].url, "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  assert.equal(slots.sharepoint.url, "https://mustedueg.sharepoint.com/:v:/s/x/IQ");
  assert.deepEqual(plain(app.topicLinksFromSlots(slots, extras).map(link => link.kind)),
    ["drive", "telegram", "drive", "telegram", "youtube", "sharepoint"]);
});

test("a link with no box of its own is kept, not dropped", () => {
  const topic = {
    links: [
      { kind: "drive", url: "https://drive.google.com/file/d/1A/view" },
      { kind: "drive", url: "https://drive.google.com/file/d/1B/view", label: "Audio" },
      { kind: "drive", url: "https://drive.google.com/file/d/1C/view", label: "Notes" }
    ]
  };
  const { slots, extras } = app.topicLinkSlots(topic);
  assert.equal(plain(extras).length, 1);
  assert.equal(extras[0].url, "https://drive.google.com/file/d/1C/view");
  const back = plain(app.topicLinksFromSlots(slots, extras));
  assert.deepEqual(back.map(link => link.url), [
    "https://drive.google.com/file/d/1A/view",
    "https://drive.google.com/file/d/1B/view",
    "https://drive.google.com/file/d/1C/view"
  ]);
});

test("a stored list wins, and an older column it does not hold is still shown", () => {
  const links = app.topicLinks({
    links: [{ kind: "youtube", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" }],
    sheetUrl: "https://drive.google.com/file/d/1Old/view"
  });
  assert.deepEqual(plain(links.map(link => link.kind)), ["youtube", "drive"]);
});

test("saving writes both shapes, so a build without the list still shows the links", () => {
  const topic = {
    id: "402-x", title: "x", kind: "lecture",
    links: [
      { kind: "drive", url: "https://docs.google.com/presentation/d/1A/edit", label: "Slides" },
      { kind: "drive", url: "https://drive.google.com/file/d/1B/view", label: "Audio" },
      { kind: "telegram", url: "https://t.me/rxflowinfographics/266" },
      { kind: "telegram", url: "https://t.me/rxflowinfographics/267", label: "Audio" },
      { kind: "youtube", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", label: "Video" }
    ]
  };
  const row = app.topicToRow(topic, "402");
  assert.equal(row.sheet_url, "https://docs.google.com/presentation/d/1A/edit");
  assert.equal(row.sheet_label, "Slides");
  assert.equal(row.audio_url, "https://drive.google.com/file/d/1B/view");
  assert.equal(row.telegram_sheet_url, "https://t.me/rxflowinfographics/266");
  assert.equal(row.telegram_url, "https://t.me/rxflowinfographics/267");
  assert.equal(row.links.length, 5);
  const back = app.topicFromRow(row);
  assert.deepEqual(plain(back.links.map(link => link.kind)), ["drive", "drive", "telegram", "telegram", "youtube"]);
});

test("removing every link clears the older columns instead of restoring them", () => {
  const row = app.topicToRow({ id: "402-x", title: "x", links: [], sheetUrl: "", audioUrl: "", telegramUrl: "" }, "402");
  assert.equal(row.sheet_url, null);
  assert.equal(row.audio_url, null);
  assert.equal(row.telegram_url, null);
  assert.deepEqual(plain(row.links), []);
});

test("a new topic asks for its link rows before the topic exists", () => {
  // The Add topic control opens the form with no topic at all. Reading its
  // links must give an empty list, not throw, or the form never opens.
  assert.deepEqual(plain(app.topicLinks(null)), []);
  assert.deepEqual(plain(app.topicLinks(undefined)), []);
  assert.deepEqual(plain(app.topicLinks({})), []);
});

test("recordings without lecture links stay in the audio columns", () => {
  const row = app.topicToRow({ links: [
    { kind: "drive", url: "https://drive.google.com/file/d/1B/view", label: "Audio" },
    { kind: "telegram", url: "https://t.me/rxflowinfographics/267", label: "Audio" }
  ] }, "401");
  assert.equal(row.sheet_url, null);
  assert.equal(row.telegram_sheet_url, null);
  assert.equal(row.audio_url, "https://drive.google.com/file/d/1B/view");
  assert.equal(row.telegram_url, "https://t.me/rxflowinfographics/267");
});

test("legacy schemas keep Telegram sheets and refuse unrepresentable links before saving", async () => {
  vm.runInContext("typedLinksAvailable = telegramSheetsAvailable = false", app);
  try {
    const telegram = { kind: "telegram", url: "https://t.me/rxflowinfographics/266" };
    const drive = { kind: "drive", url: "https://drive.google.com/file/d/1B/view" };
    const sharepoint = { kind: "sharepoint", url: "https://contoso.sharepoint.com/sites/x/a.mp4" };
    await assert.rejects(app.saveNewsTopic({ links: [sharepoint] }, "401"), /database update/);
    await assert.rejects(app.saveNewsTopic({ links: [drive, telegram] }, "401"), /database update/);
    assert.equal(app.topicToRow({ links: [telegram] }, "401").sheet_url, telegram.url);
  } finally {
    vm.runInContext("typedLinksAvailable = telegramSheetsAvailable = true", app);
  }
});
