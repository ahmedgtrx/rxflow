// Covered-topic progress. One rule decides which covered topics belong to a
// module, its subjects and its branches, and one rule turns them into a number,
// so the module row, the subject row and the panel cannot disagree.

// A topic can be filed against a lecture that has since been replaced by
// another one (a book split into its chapters, a renamed lecture). The catalog
// aliases say where that id went, so the topic stays with its lecture.
function topicLectureId(topic, aliases) {
  return topic.lectureId ? (aliases[topic.lectureId] ?? topic.lectureId) : null;
}

function moduleTopics(module, topics, aliases) {
  const lectureIds = new Set(module.lectures.map(lecture => lecture.id));
  const subjectIds = new Set(module.subjects.map(subject => subject.id));
  return topics.filter(topic => {
    const lectureId = topicLectureId(topic, aliases);
    return lectureId ? lectureIds.has(lectureId) : subjectIds.has(topic.subjectId);
  });
}

// A topic linked to a lecture takes that lecture's subject and branch; a topic
// added by hand carries its own.
function topicSubject(topic, lecturesById, aliases) {
  return lecturesById.get(topicLectureId(topic, aliases))?.subjectId || topic.subjectId || "";
}

function topicBranch(topic, lecturesById, aliases) {
  return topic.branch || lecturesById.get(topicLectureId(topic, aliases))?.branch || "";
}

function topicOrderLists(topics) {
  return [topics.filter(t => t.status === "upcoming"), topics.filter(t => t.status !== "upcoming")];
}

function coverageOf(topics, doneIds) {
  let done = 0, total = 0;
  for (const topic of topics) {
    if (topic.status === "upcoming") continue;
    total++;
    if (doneIds.has(topic.id)) done++;
  }
  return { done, total, percent: completionPercent(done, total) };
}

function groupCoveredTopics(subjects, topics, lecturesById, aliases, canEdit) {
  // A module divided into branches, or holding more than one subject, gets one
  // section per part; each section files the topics added from it under its
  // own subject, so the add control needs no subject picker.
  const sections = subjects.flatMap(subject => (subject.branches ?? []).length
    ? subject.branches.map(branch => ({
      key: `${subject.id}:${branch.id}`,
      title: branch.title,
      subjectId: subject.id,
      branch: branch.id,
      kind: "lecture", topics: []
    }))
    : subjects.length > 1
      ? [{ key: `${subject.id}:all`, title: subject.title, subjectId: subject.id, branch: null, kind: "lecture", topics: [] }]
      : []);

  if (!sections.length) {
    return [{ subjectId: subjects[0]?.id, branch: null, kind: "lecture", topics }];
  }

  const byKey = new Map(sections.map(section => [section.key, section]));

  // Keep clinical rounds after the catalog sections, in subject order.
  const clinical = new Map(subjects.map(subject => [subject.id, { title: subject.title, topics: [] }]));
  for (const topic of topics) {
    const id = topicSubject(topic, lecturesById, aliases);
    const branch = topicBranch(topic, lecturesById, aliases);
    const section = byKey.get(`${id}:${branch || "all"}`);
    if (!clinical.has(id)) clinical.set(id, { title: id, topics: [] });
    (section ?? clinical.get(id)).topics.push(topic);
  }
  for (const [id, group] of clinical) {
    if (!group.topics.length && !(canEdit && subjects.length === 1)) continue;
    sections.push({
      key: `${id}:clinical`,
      title: clinical.size > 1 ? `Clinical · ${group.title ?? id}` : "Clinical",
      subjectId: id, branch: null, kind: "clinical", topics: group.topics
    });
  }
  return sections;
}
