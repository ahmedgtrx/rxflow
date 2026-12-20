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
  return (data?.files ?? [])
    .filter(file => lectures.has(file.lectureId))
    .map(file => ({ ...file, lecture: lectures.get(file.lectureId) }))
    .sort((a, b) => (a.lecture.order ?? 0) - (b.lecture.order ?? 0));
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
    title.textContent = file.lecture.title;
    links.className = "topic-links";

    text.append(title);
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
    row.append(text, links);
    item.append(row);
    list.append(item);
  }
  panel.append(list);
  return panel;
}
