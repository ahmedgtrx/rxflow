import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// Check generated content through the same window properties used by lecture.js.
function readData(path, property) {
  const window = {};
  runInNewContext(readFileSync(path, 'utf8'), { window }, { filename: path });
  return window[property];
}

for (const semester of readdirSync('content').filter(name => /^\d{3}$/.test(name))) {
  test('Lecture IDs and files in ' + semester, () => {
    const root = 'content/' + semester;
    const catalog = readData(root + '/catalog.js', 'libraryCatalog');
    assert.equal(catalog.semester, semester);
    const ids = new Set();
    for (const { id } of catalog.lectures) {
      assert.ok(id && !ids.has(id), 'Missing or duplicate lecture ID: ' + id);
      ids.add(id);
      const data = readData(root + '/lectures/' + id + '.js', 'lectureData');
      assert.equal(data.id, id);
    }
    assert.ok(ids.size > 0);
  });
}
