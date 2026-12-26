function publishCatalog(catalog) {
  window.libraryCatalog = catalog.semester === "401" ? {
    ...catalog,
    lectures: catalog.lectures.filter(lecture => !hiddenLectureIds.has(lecture.id)),
  } : catalog;
  return window.libraryCatalog;
}

async function loadCatalog(semester, { fresh = false } = {}) {
  const cache = semesterCache(semester, "catalog");
  const cached = !fresh && cache.read();
  if (cached?.semester === semester && Array.isArray(cached.lectures)) {
    return publishCatalog(cached);
  }
  const source = `content/${semester}/catalog.js`;
  await loadScript(fresh ? `${source}?v=${Date.now()}` : source);
  const catalog = window.libraryCatalog;
  if (catalog?.semester !== semester || !Array.isArray(catalog.lectures)) {
    throw new Error(`Library catalog for Semester ${semester} is invalid.`);
  }
  // Keep the full cache so restoring a lecture needs no cache invalidation.
  cache.save(catalog);
  return publishCatalog(catalog);
}
