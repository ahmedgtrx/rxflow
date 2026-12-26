import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { setImmediate as settle } from "node:timers/promises";

const source = readFileSync(new URL("../js/practice/wrong-answers.js", import.meta.url), "utf8");

function mockBank() {
  const storage = new Map();
  const writes = [];
  const client = {
    select() { return this; },
    eq() { return this; },
    order() { return this; },
    range: async () => ({ data: [] }),
    rpc(name, { answer }) {
      assert.equal(name, "merge_mcq_answer");
      return { async single() { writes.push(answer); return { data: answer }; } };
    }
  };
  const browser = { addEventListener() {} };
  const context = {
    window: browser, document: browser, questionKey: q => q.id,
    rxSession: { user: { id: "a" } }, supabaseClient: { from: () => client, rpc: client.rpc },
    localStorage: {
      getItem: key => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key)
    }
  };
  vm.runInNewContext(source, context);
  const bank = browser.rxWrongAnswers;
  const answer = (id, correct) => bank.record({ question: { id }, correct, semester: "401" });
  return { context, storage, client, writes, bank, answer };
}

test("answers during an upload are sent, including a correction to the same question", async () => {
  const { bank, writes, answer } = mockBank();
  await bank.ready();
  answer("q1", false);
  answer("q2", false);
  answer("q1", true);
  await settle();
  assert.deepEqual(writes.map(row => [row.question_key, row.last_correct]).sort(),
    [["q1", false], ["q1", true], ["q2", false]]);
});

test("sign-out while a write is completing cannot copy account answers into guest storage", async () => {
  const { context, storage, bank, answer } = mockBank();
  await bank.ready();
  answer("q1", false);
  context.rxSession = null;
  bank.rows();
  await settle();
  assert.equal(storage.has("rxflow:guest:mcq-answers:v1"), false);
});

test("a late read cannot write the prior account's rows under the new account", async () => {
  const { context, storage, client, bank } = mockBank();
  await bank.ready();
  client.range = async () => ({ data: [{ question_key: "q1", last_correct: false }] });
  const reading = bank.refresh();
  context.rxSession = { user: { id: "b" } };
  bank.rows();
  await reading;
  assert.equal(storage.has("rxflow:mcq-answers:v1:b"), false);
});

test("equivalent timestamps do not requeue a synced answer", async () => {
  const { client, bank, writes, answer } = mockBank();
  await bank.ready();
  answer("q1", false);
  await settle();
  const row = writes[0];
  client.range = async () => ({ data: [{ ...row, last_answered_at: row.last_answered_at.replace("Z", "+00:00") }] });
  await bank.refresh();
  assert.equal(writes.length, 1);
});

