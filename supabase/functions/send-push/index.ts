import webpush from "web-push";
import { createHmac, timingSafeEqual } from "node:crypto";
import { deliver } from "./delivery.mjs";

function required(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error("Missing " + name);
  return value;
}

async function rpc(name: string, args: unknown) {
  const key = required("SUPABASE_SERVICE_ROLE_KEY");
  const response = await fetch(
    required("SUPABASE_URL") + "/rest/v1/rpc/" + name,
    {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!response.ok) throw new Error("RPC failed");
  return response.status === 204 ? null : response.json();
}

Deno.serve(async (req) => {
  const timestamp = req.headers.get("x-push-time") || "";
  const secret = required("PUSH_CRON_TOKEN");
  if (req.method !== "POST" || secret.length < 32 || !/^\d{10}$/.test(timestamp) ||
    Math.abs(Date.now() / 1000 - Number(timestamp)) > 60) {
    return new Response(null, { status: 403 });
  }
  const expected = createHmac("sha256", secret).update("send-push:" + timestamp).digest("hex");
  const supplied = req.headers.get("x-push-signature") || "";
  const encoder = new TextEncoder();
  if (!/^[a-f0-9]{64}$/.test(supplied) ||
    !timingSafeEqual(encoder.encode(expected), encoder.encode(supplied))) {
    return new Response(null, { status: 403 });
  }

  try {
    const publicKey = required("VAPID_PUBLIC_KEY");
    webpush.setVapidDetails(
      required("VAPID_SUBJECT"),
      publicKey,
      required("VAPID_PRIVATE_KEY"),
    );
    const sign = (
      sub: Parameters<typeof webpush.generateRequestDetails>[0],
      body: string,
    ) =>
      webpush.generateRequestDetails(sub, body, {
        TTL: 3600,
        contentEncoding: "aes128gcm",
      });
    const totals: Record<string, number> = {};
    const deadline = Date.now() + 35000;
    for (let i = 0; i < 20 && Date.now() < deadline; i++) {
      const jobs = await rpc("claim_push", { p_key: publicKey });
      if (!jobs.length) break;
      const results = await Promise.all(
        jobs.map((job: unknown) => deliver(job, sign)),
      );
      await rpc("finish_push", { p_results: results });
      for (const { outcome } of results) {
        totals[outcome] = (totals[outcome] || 0) + 1;
      }
    }
    console.log("Push totals", totals);
    return Response.json(totals);
  } catch {
    return new Response("Push worker failed", { status: 500 });
  }
});
