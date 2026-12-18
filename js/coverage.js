// Covered-topic progress. One rule decides which covered topics belong to a
// module, its subjects and its branches, and one rule turns them into a number,
// so the module row, the subject row and the panel cannot disagree.

function moduleTopics(module, topics) {
  const lectureIds = new Set(module.lectures.map(lecture => lecture.id));
  const subjectIds = new Set(module.subjects.map(subject => subject.id));
  return topics.filter(topic => topic.lectureId
    ? lectureIds.has(topic.lectureId)
    : subjectIds.has(topic.subjectId));
}

// A topic linked to a lecture takes that lecture's subject and branch; a topic
// added by hand carries its own.
function topicSubject(topic, lecturesById) {
  return lecturesById.get(topic.lectureId)?.subjectId || topic.subjectId || "";
}

function topicBranch(topic, lecturesById) {
  return topic.branch || lecturesById.get(topic.lectureId)?.branch || "";
}

function coverageOf(topics, doneIds) {
  let done = 0;
  for (const topic of topics) if (doneIds.has(topic.id)) done++;
  return { done, total: topics.length, percent: completionPercent(done, topics.length) };
}
