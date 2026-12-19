import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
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

test("push carries a bounded list of exact item IDs and the device total", () => {
  const ids = ["a&b", "second", ...Array(200).fill("long-topic-id")];
  const message = payload({ ...job, ids, badge: 8 });
  const url = new URL(message.url, "https://example.org");
  assert.deepEqual(url.searchParams.getAll("item").slice(0, 2), ids.slice(0, 2));
  assert.ok(message.url.length < 1900);
  assert.equal(message.badge, 8);
});

test("worker updates and clears badges without losing the click destination", async () => {
  const handlers = {};
  const badges = [];
  let notification, opened;
  const self = {
    location: { origin: "https://example.org" },
    addEventListener(name, handler) { handlers[name] = handler; },
    registration: { showNotification(title, options) { notification = options; } },
    clients: { matchAll: () => [], openWindow(url) { opened = url; } },
  };
  const navigator = {
    setAppBadge: count => badges.push(count),
    clearAppBadge: () => badges.push(0),
  };
  runInNewContext(readFileSync(new URL("../../sw.js", import.meta.url), "utf8"), { self, navigator, URL });
  const dispatch = (name, event) => new Promise(resolve => handlers[name]({ ...event, waitUntil: resolve }));
  for (const badge of [4, 0, undefined]) {
    const message = payload({ ...job, category: "general_news", ids: ["item&1"], badge });
    await dispatch("push", { data: { json: () => message } });
  }
  assert.deepEqual(badges, [4, 0]);
  await dispatch("notificationclick", { notification: { ...notification, close() {} } });
  assert.equal(opened, "https://example.org/news.html?semester=302&item=item%261#news-feed");
  let focused = false;
  self.clients.matchAll = () => [{
    url: opened,
    navigate(url) {
      assert.equal(url, opened);
      return { focus() { focused = true; } };
    },
  }];
  await dispatch("notificationclick", { notification: { ...notification, close() {} } });
  assert.ok(focused);
});

test("the app refreshes the badge after saving manual news and topic checks", async () => {
  const badges = [];
  let total = 2;
  const window = { addEventListener() {} };
  const context = {
    window, rxSession: { user: { id: "student" } }, rxProfile: null,
    pushOwnerKey: "owner", whenSignedIn: render => Promise.resolve().then(render),
    document: { addEventListener() {}, getElementById() {} },
    localStorage: { getItem: key => key === "owner" ? "student" : null, setItem() {}, removeItem() {} },
    navigator: {
      setAppBadge: count => badges.push(count), clearAppBadge: () => badges.push(0),
      serviceWorker: { getRegistration: () => ({ pushManager: { getSubscription: () => job.subscription } }) },
    },
    supabaseClient: {
      rpc: () => ({ data: total }),
      from: () => ({ upsert() { total--; return {}; } }),
    },
  };
  for (const file of ["push", "progress"]) {
    runInNewContext(readFileSync(new URL(`../../js/${file}.js`, import.meta.url), "utf8"), context);
  }
  const settle = () => new Promise(resolve => setImmediate(resolve));
  await settle();
  context.progressStore("news", "302").set("a", true);
  await settle();
  context.progressStore("topic", "302").set("b", true);
  await settle();
  assert.deepEqual(badges, [2, 1, 0]);
});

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
