import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { payload } from "../supabase/functions/send-push/delivery.mjs";

const app = vm.createContext({
  window: { addEventListener() {}, libraryCatalog: {
    semester: "402", subjects: [{ id: "g" }], lectures: []
  } },
  document: { addEventListener() {} }
});
for (const file of ["progress/progress", "progress/coverage", "shared/topic-links", "news/news-store"]) {
  vm.runInContext(readFileSync(new URL("../js/" + file + ".js", import.meta.url), "utf8"), app);
}

const topics = ["a", "b", "c", "d"].map((id, i) => ({
  id, subjectId: "g", status: i % 2 ? "upcoming" : undefined
}));

test("legacy entries count, upcoming entries never count even with past checks", () => {
  const checked = new Set(["a", "b"]);
  assert.deepEqual({ ...app.coverageOf(topics, checked) }, { done: 1, total: 2, percent: 50 });
  assert.equal(app.coverageOf([topics[1]], checked).total, 0);
});

test("the two lists reorder independently within the same subject", () => {
  for (const ids of [["a", "c"], ["b", "d"]]) assert.ok(app.matchesCoveredSection("402", topics, ids));
  for (const ids of [["a", "b"], ["a"], ["b", "d", "c"]]) {
    assert.equal(app.matchesCoveredSection("402", topics, ids), false);
  }
});

test("status and date round-trip without changing clinical type or attachments", () => {
  const topic = { ...topics[1], kind: "clinical", lectureDate: "2027-01-02", sheetUrl: "https://example.org/sheet" };
  const result = app.topicFromRow(app.topicToRow(topic, "402"));
  for (const field of Object.keys(topic)) assert.equal(result[field], topic[field]);
  assert.equal(app.topicToRow({ ...result, status: "covered" }, "402").lecture_date, null);
  assert.equal(app.topicToRow(topics[0], "402").status, "covered");
});

test("push notifications distinguish upcoming, mixed and covered batches", () => {
  const job = { semester: "402", category: "topics", count: 2, ids: ["a", "b"] };
  assert.match(payload({ ...job, upcoming: 2 }).title, /Next lecture/);
  assert.match(payload({ ...job, upcoming: 1 }).title, /Lecture updates/);
  assert.match(payload(job).title, /Covered in uni/);
  assert.match(payload(job).url, /item=a&item=b/);
});
