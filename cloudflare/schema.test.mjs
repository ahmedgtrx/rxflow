import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import test from 'node:test';

const sql = readFileSync(new URL('./migrations/0001_rxflow.sql', import.meta.url), 'utf8');
function fixture() {
  const db = new DatabaseSync(':memory:');
  db.exec(sql);
  db.exec(`INSERT INTO users(id,google_sub,email) VALUES
    ('a','google-a','a@example.invalid'),('b','google-b','b@example.invalid');
    INSERT INTO profiles(id,semester) VALUES('a','401'),('b','402');`);
  return db;
}

test('all active tables and historical receipts exist, archives excluded', () => {
  const db = fixture();
  try {
    const names = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(x=>x.name);
    assert.deepEqual(names, ['assignment_progress','assignments','exam_schedule','lecture_progress','mcq_answers','mcq_miss_receipts','news_edits','news_imports','news_items','news_progress','news_topics','oauth_states','profiles','push_batches','push_config','push_devices','push_jobs','push_sources','sessions','site_admins','topic_progress','users']);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  } finally { db.close(); }
});

test('source identity immutable mapping, semester whitelist and role scope', () => {
  const db = fixture();
  try {
    assert.throws(()=> db.exec("INSERT INTO users(id,google_sub,email) VALUES ('c','google-a','c@example.invalid')"), /UNIQUE/);
    assert.throws(()=> db.exec("UPDATE profiles SET semester='999' WHERE id='a'"), /CHECK/);
    assert.throws(()=> db.exec("INSERT INTO site_admins(user_id,semesters) VALUES('a','[\"999\"]')"), /invalid admin scope/);
    db.exec("INSERT INTO site_admins(user_id,semesters) VALUES('a','[\"401\"]'),('b',NULL)");
    assert.throws(()=> db.exec("UPDATE site_admins SET semesters='[402]' WHERE user_id='a'"), /invalid admin scope/);
    assert.throws(()=> db.exec("INSERT INTO sessions(token_hash,user_id,csrf_hash,expires_at) VALUES('t','absent','c','2030-01-01T00:00:00.000Z')"), /FOREIGN KEY/);
  } finally { db.close(); }
});

test('legacy upcoming tick import, new tick restriction and source shape', () => {
  const db = fixture();
  try {
    db.exec("INSERT INTO topic_progress(user_id,topic_id,semester) VALUES('a','topic','401')");
    db.exec("INSERT INTO news_topics(id,semester,title,status,lecture_date) VALUES('topic','401','Synthetic','upcoming','2030-01-01')");
    assert.throws(()=> db.exec("INSERT INTO topic_progress(user_id,topic_id,semester) VALUES('b','topic','401')"), /upcoming/);
    assert.equal(db.prepare("SELECT count(*) AS n FROM topic_progress WHERE topic_id='topic'").get().n,1);
    assert.throws(()=> db.exec("UPDATE news_topics SET status='covered' WHERE id='topic'"), /CHECK/);
    assert.throws(()=> db.exec("UPDATE news_topics SET links='{}' WHERE id='topic'"), /CHECK/);
    assert.throws(()=> db.exec(`UPDATE news_topics SET links='[{"kind":"drive","url":"https://drive.google.com.evil.invalid/"}]' WHERE id='topic'`), /invalid typed topic link/);
    assert.throws(()=> db.exec(`UPDATE news_topics SET links='["text"]' WHERE id='topic'`), /invalid typed topic link/);
    db.exec(`UPDATE news_topics SET links='[{"kind":"youtube","url":"https://www.youtube.com/playlist?list=x"},{"kind":"sharepoint","url":"https://university.sharepoint.com/a"}]' WHERE id='topic'`);
    assert.throws(()=> db.exec("UPDATE news_topics SET updated_by='private@example.invalid' WHERE id='topic'"), /CHECK/);
    db.exec("UPDATE news_topics SET status='covered',lecture_date=NULL WHERE id='topic'");
    db.exec("INSERT INTO topic_progress(user_id,topic_id,semester) VALUES('b','topic','401')");
    assert.equal(db.prepare('SELECT count(*) AS n FROM topic_progress').get().n,2);
  } finally { db.close(); }
});

test('MCQ receipt uniqueness, six-digit sort and user cascades', () => {
  const db = fixture();
  try {
    db.exec(`INSERT INTO mcq_miss_receipts(user_id,miss_id,merge_batch_id) VALUES('a','miss','batch-1');
      INSERT INTO mcq_miss_receipts(user_id,miss_id,merge_batch_id) VALUES('a','miss','batch-2') ON CONFLICT DO NOTHING;
      INSERT INTO mcq_miss_receipts(user_id,miss_id) VALUES('b','miss');
      INSERT INTO mcq_answers(user_id,question_key) VALUES('a','q');`);
    assert.equal(db.prepare("SELECT count(*) AS n FROM mcq_miss_receipts WHERE user_id='a' AND merge_batch_id='batch-2'").get().n,0);
    assert.match(db.prepare('SELECT last_answered_at FROM mcq_answers').get().last_answered_at,/\.\d{6}Z$/);
    assert.equal(db.prepare("SELECT '2030-01-01T00:00:00.000001Z' < '2030-01-01T00:00:00.000002Z' AS ok").get().ok,1);
    db.exec("DELETE FROM users WHERE id='a'");
    assert.equal(db.prepare('SELECT count(*) AS n FROM mcq_answers').get().n,0);
    assert.equal(db.prepare('SELECT count(*) AS n FROM mcq_miss_receipts').get().n,1);
  } finally { db.close(); }
});

test('source history survives expiry while jobs cascade', () => {
  const db = fixture();
  try {
    db.exec(`INSERT INTO push_batches(id,semester,category,subject) VALUES('batch','401','topics','med401');
      INSERT INTO push_sources(entity,source_id,batch) VALUES('news_topics','t','batch');
      INSERT INTO push_devices(id,owner_id,endpoint,keys,prefs) VALUES('dev','a','https://example.invalid/device','{}','{}');
      INSERT INTO push_jobs(batch,device) VALUES('batch','dev');
      DELETE FROM push_batches WHERE id='batch';`);
    assert.equal(db.prepare('SELECT count(*) AS n FROM push_jobs').get().n,0);
    assert.equal(db.prepare('SELECT batch FROM push_sources').get().batch,null);
    assert.match(db.prepare('SELECT added_at FROM push_sources').get().added_at,/\.\d{6}Z$/);
    db.exec("DELETE FROM users WHERE id='a'");
    assert.equal(db.prepare('SELECT count(*) AS n FROM push_devices').get().n,0);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally { db.close(); }
});
