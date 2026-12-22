// Netlify scheduled function: random "tips & offers" push notifications, 3 a day for every customer who opted in.
// Runs every 30 minutes from 9:00 to 19:30 Lagos time. Each customer has three random half-hour slots a day
// (one morning, one afternoon, one evening); this run sends to whoever's slot is now. No setup needed.
import { PUSH_SECRET, SITE_URL } from "../../lib/push-config";

export default async () => {
  const base = (process.env.URL || SITE_URL).replace(/\/+$/, "");
  try {
    const res = await fetch(base + "/api/push/promo?key=" + encodeURIComponent(PUSH_SECRET), { cache: "no-store" });
    console.log("[promo-push]", res.status, (await res.text()).slice(0, 500));
  } catch (e) {
    console.error("[promo-push] request failed", e instanceof Error ? e.message : e);
  }
};

export const config = { schedule: "0,30 8-18 * * *" }; // UTC; Lagos is UTC+1
