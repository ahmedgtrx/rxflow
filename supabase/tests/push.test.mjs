import test from "node:test";
import assert from "node:assert/strict";
import { deliver, payload } from "../functions/send-push/delivery.mjs";

const job = {
  batch: "one",
  device: "two",
  lease: "lease",
  semester: "302",
  category: "topics",
  subject: "med&x",
  count: 2,
  title: "Cardiology",
  subscription: {
    endpoint: "https://fcm.googleapis.com/fcm/send/" + "a".repeat(30),
  },
};
const sign = () => ({ headers: {}, body: "mock" });

test("grouped, tagged and general routing", () => {
  assert.deepEqual(payload(job), {
    title: "RxFlow · Covered in uni",
    body: "2 new topics · med&x",
    url: "/library.html?semester=302&subject=med%26x&section=topics",
    tag: "rx-one",
  });
  assert.equal(
    payload({ ...job, category: "subject_news" }).url,
    "/library.html?semester=302&subject=med%26x&section=subject-news",
  );
  assert.equal(
    payload({ ...job, category: "general_news", semester: "501" }).url,
    "/news.html?semester=501",
  );
  assert.equal(payload({ ...job, count: 1 }).body, "Cardiology");
});

test("only permitted providers, no redirects, no network on skipped jobs", async () => {
  let calls = 0;
  const send = async (_, opts) => {
    calls++;
    assert.equal(opts.redirect, "manual");
    return new Response(null, { status: 302 });
  };
  for (
    const endpoint of [
      "http://localhost",
      "https://web.push.apple.com@evil.org/abcdef0123456789",
      "https://web.push.apple.com/../abcdef0123456789",
      job.subscription.endpoint + "?x",
    ]
  ) {
    assert.equal(
      (await deliver({ ...job, subscription: { endpoint } }, sign, send))
        .outcome,
      "invalid",
    );
  }
  assert.equal(
    (await deliver({ ...job, subscription: null }, sign, send)).outcome,
    "skipped",
  );
  assert.equal(calls, 0);
  for (
    const endpoint of [
      job.subscription.endpoint,
      "https://web.push.apple.com/abcdef0123456789",
      "https://updates.push.services.mozilla.com/wpush/v2/abcdef0123456789",
    ]
  ) {
    assert.equal(
      (await deliver({ ...job, subscription: { endpoint } }, sign, send))
        .outcome,
      "invalid",
    );
  }
  assert.equal(calls, 3);
});

test("delivery outcomes carry only job identifiers and result", async () => {
  for (
    const [status, outcome] of [
      [201, "sent"],
      [404, "expired"],
      [410, "expired"],
      [429, "retry"],
      [500, "retry"],
      [403, "retry"],
      [400, "invalid"],
    ]
  ) {
    const result = await deliver(
      job,
      sign,
      async () => new Response(null, { status }),
    );
    assert.deepEqual(result, {
      batch: "one",
      device: "two",
      lease: "lease",
      outcome,
    });
  }
  assert.equal(
    (await deliver(job, sign, async () => {
      throw Error();
    })).outcome,
    "retry",
  );
});
