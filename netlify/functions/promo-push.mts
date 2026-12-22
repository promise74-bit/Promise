// Netlify scheduled function: sends random "tips & offers" push notifications to customers who opted in.
// Runs six times a day (9am, 11am, 1pm, 3pm, 5pm, 7pm Lagos time). Each run gives every opted-in customer a small
// random chance, so messages arrive at unpredictable times, at most 1 a day and 3 a week per person.
// Needs PROMO_PUSH_KEY in the Netlify environment (same value the app uses). Without it, nothing is sent.
export default async () => {
  const key = process.env.PROMO_PUSH_KEY;
  if (!key) { console.log("[promo-push] PROMO_PUSH_KEY is not set; skipping"); return; }
  const base = (process.env.URL || "https://promisecomputerresearch.com.ng").replace(/\/+$/, "");
  try {
    const res = await fetch(base + "/api/push/promo?key=" + encodeURIComponent(key), { cache: "no-store" });
    console.log("[promo-push]", res.status, (await res.text()).slice(0, 500));
  } catch (e) {
    console.error("[promo-push] request failed", e instanceof Error ? e.message : e);
  }
};

export const config = { schedule: "0 8,10,12,14,16,18 * * *" }; // UTC; Lagos is UTC+1
