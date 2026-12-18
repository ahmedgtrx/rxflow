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

function coverageOf(topics, doneIds) {
  let done = 0;
  for (const topic of topics) if (doneIds.has(topic.id)) done++;
  return { done, total: topics.length, percent: completionPercent(done, topics.length) };
}
