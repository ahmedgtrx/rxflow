async function loadCatalog(semester, { fresh = false } = {}) {
  const cache = semesterCache(semester, "catalog");
  const cached = !fresh && cache.read();
  if (cached?.semester === semester && Array.isArray(cached.lectures)) {
    window.libraryCatalog = cached;
    return cached;
  }
  const source = `content/${semester}/catalog.js`;
  await loadScript(fresh ? `${source}?v=${Date.now()}` : source);
  const catalog = window.libraryCatalog;
  if (catalog?.semester !== semester || !Array.isArray(catalog.lectures)) {
    throw new Error(`Library catalog for Semester ${semester} is invalid.`);
  }
  cache.save(catalog);
  return catalog;
}
