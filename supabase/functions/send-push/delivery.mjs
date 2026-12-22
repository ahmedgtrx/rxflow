const endpoints =
  /^https:\/\/(?:fcm\.googleapis\.com\/(?:fcm\/send|wp)\/|web\.push\.apple\.com\/|updates\.push\.services\.mozilla\.com\/wpush\/v[12]\/)[A-Za-z0-9_:-]{16,}$/;

export function payload({ category, semester, subject, batch, count, upcoming = 0, title, ids = [], badge }) {
  const topics = category === "topics";
  const topicTitle = !upcoming ? "Covered in uni"
    : upcoming === count ? "Next lecture" : "Lecture updates";
  const general = category === "general_news";
  const params = new URLSearchParams({ semester });
  if (!general) {
    if (subject) params.set("subject", subject);
    params.set("section", topics ? "topics" : "subject-news");
  }
  // Bound long topic batches so the encrypted push still fits on mobile.
  for (const id of ids) {
    if (params.toString().length + encodeURIComponent(id).length > 1800) break;
    params.append("item", id);
  }
  return {
    ...(Number.isSafeInteger(badge) && badge >= 0 ? { badge } : {}),
    title: "RxFlow · " +
      (topics ? topicTitle : general ? "General news" : "Subject news"),
    body: count > 1
      ? count + (upcoming === count ? " upcoming topics" : " new topics") + (subject ? " · " + subject : "")
      : title,
    url: (general ? "/news.html?" : "/library.html?") + params,
    tag: "rx-" + batch,
  };
}

export async function deliver(job, sign, send = fetch) {
  const { subscription, batch, device, lease } = job;
  const result = (outcome) => ({ batch, device, lease, outcome });
  if (!subscription) return result("skipped");
  const url = subscription.endpoint;
  if (url.length > 2048 || !endpoints.test(url)) return result("invalid");
  let request;
  try {
    request = sign(subscription, JSON.stringify(payload(job)));
  } catch {
    return result("invalid");
  }
  try {
    const response = await send(url, {
      method: "POST",
      headers: request.headers,
      body: request.body,
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
    await response.body?.cancel().catch(() => {});
    if (response.ok) return result("sent");
    if ([404, 410].includes(response.status)) return result("expired");
    if (
      [401, 403, 408, 429].includes(response.status) || response.status >= 500
    ) return result("retry");
    return result("invalid");
  } catch {
    return result("retry");
  }
}
