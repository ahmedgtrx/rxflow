import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createRequire } from "node:module";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const source = read("../../js/coverage.js") + "\n" + read("../../js/news-store.js");
const rows = [
  { id: "a", subject_id: "s", lecture_id: "old" },
  { id: "b", subject_id: "s", branch: "y" },
  { id: "c", subject_id: "s", branch: "x" },
  { id: "d", subject_id: "s", branch: "x" }
];

async function setup(semester = "401") {
  const calls = [];
  const client = {
    from(name) {
      return {
        data: name === "news_topics" ? rows : name === "news_imports" ? [{ semester }] : [],
        select() { return this; }, eq() { return this; }, order() { return this; },
        update(fields) { calls.push(["update", fields]); return this; },
        insert(fields) { calls.push(["insert", fields]); return this; },
        single() { return this; }
      };
    },
    rpc(name, params) { calls.push([name, params]); return {}; }
  };
  const window = { libraryCatalog: {
    semester, aliases: { old: "new" },
    lectures: [{ id: "new", subjectId: "s", branch: "x" }],
    subjects: [{ id: "s", branches: [{ id: "x" }, { id: "y" }] }]
  }};
  const context = { supabaseClient: client, window };
  runInNewContext(source, context);
  await context.loadBulletin(semester);
  return { ...context, calls };
}

test("real catalogs accept linked topics in the same visible section", async () => {
  for (const semester of ["101","102","201","202","301","302","401","402","501","502"]) {
    const context = await setup(semester);
    runInNewContext(read(`../../content/${semester}/catalog.js`), context);
    const lectureId = context.window.libraryCatalog.lectures[0].id;
    const topics = ["first","second"].map(id => ({ id, lectureId }));
    assert.ok(context.matchesCoveredSection(semester, topics, ["first","second"]), semester);
  }
});

test("one RPC for a complete alias-resolved section", async () => {
    const semester = "401";
    const { calls, reorderTopics } = await setup(semester);
    await reorderTopics(semester, ["a","c","d"], ["d","a","c"]);
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], "reorder_topics");
    assert.equal(calls[0][1].p_semester, semester);
    assert.equal(calls[0][1].p_snapshot.length, 4);
});

test("reject incomplete, mixed, stale or malformed sections and report RPC errors", async () => {
  const { calls, reorderTopics, supabaseClient } = await setup();
  for (const ids of [["a","c"], ["a","b","d"], ["c","a","d"], ["a","a"], ["a",null]]) {
    await assert.rejects(reorderTopics("401", ids, ids.toReversed()));
  }
  await assert.rejects(reorderTopics("401", ["a","c","d"], ["a","c","b"]));
  assert.equal(calls.length, 0);
  supabaseClient.rpc = () => ({ error: { code: "PT409" } });
  await assert.rejects(reorderTopics("401", ["a","c","d"], ["d","a","c"]), /Refresh/);
});

test("only a new topic writes a position", async () => {
  const { calls, saveNewsTopic } = await setup();
  await saveNewsTopic({ id: "a", position: 99 }, "401");
  await saveNewsTopic({ id: "new", position: 6 }, "401");
  assert.equal(calls[0][0], "update");
  assert.ok(!("position" in calls[0][1]));
  assert.equal(calls[1][1].position, 6);
});

const require = createRequire(import.meta.url);
let PGlite;
try { ({ PGlite } = require("@electric-sql/pglite")); }
catch (error) { if (error.code !== "MODULE_NOT_FOUND") throw error; }

test("atomic reorder with RLS, ties, hidden topics and stale snapshots", { skip: !PGlite }, async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create role authenticated;
    create role anon;
    create function public.is_semester_admin(text) returns boolean language sql as $$ select $1 = '401' $$;
    create table news_topics(id text primary key, semester text, position int, hidden boolean default false,
      subject_id text default 's', branch text, lecture_id text);
    alter table news_topics enable row level security;
    create policy visible on news_topics for select using (not hidden);
    create policy admin on news_topics for all using (public.is_semester_admin(semester));
    grant select,insert,update,delete on news_topics to authenticated;
    insert into news_topics(id,semester,position,branch,lecture_id,hidden) values
      ('a','401',5,null,'old',false),('b','401',5,'y',null,false),
      ('c','401',7,'x',null,false),('d','401',8,'x',null,false),
      ('e','401',9,null,null,true),('f','402',5,null,null,false);
  `);
  await db.exec(read("../migrations/20261221000001_reorder_topics.sql"));
  await db.exec("set role authenticated");
  const { calls, reorderTopics } = await setup();
  await reorderTopics("401", ["a","c","d"], ["d","a","c"]);
  const params = Object.values(calls[0][1]);
  const run = values => db.query("select public.reorder_topics($1,$2,$3,$4)", values);
  await assert.rejects(run(["402", ...params.slice(1)]), { code: "42501" });
  await assert.rejects(run(["401",params[1],["d","d","c"],params[3]]), { code: "22023" });
  await assert.rejects(run(["401",["a","e"],["e","a"],params[3]]), { code: "PT409" });
  await run(params);
  await assert.rejects(run(params), { code: "PT409" });
  await db.exec("reset role");
  const result = await db.query("select id,position from news_topics order by position,id");
  assert.deepEqual(result.rows.map(r => [r.id,r.position]), [["d",0],["b",1],["a",2],["c",3],["f",5],["e",9]]);
});
