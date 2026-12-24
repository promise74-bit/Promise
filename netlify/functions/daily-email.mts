// Netlify scheduled function: the automated daily email. Every 10 minutes from 8:00 to 9:50 Lagos time it sends the next
// batch (60) of customers who have not had today's email, up to 250 a day (inside Brevo's free plan). No setup needed.
import { PUSH_SECRET, SITE_URL } from "../../lib/push-config";

export default async () => {
  const base = (process.env.URL || SITE_URL).replace(/\/+$/, "");
  try {
    const res = await fetch(base + "/api/email/daily?key=" + encodeURIComponent(PUSH_SECRET), { cache: "no-store" });
    console.log("[daily-email]", res.status, (await res.text()).slice(0, 500));
  } catch (e) {
    console.error("[daily-email] request failed", e instanceof Error ? e.message : e);
  }
};

export const config = { schedule: "*/10 7-8 * * *" }; // UTC; Lagos is UTC+1, so 8:00-9:50
