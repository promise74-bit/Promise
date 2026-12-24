// Netlify scheduled function: pushes "your order is waiting for payment" once per unpaid order. Every 15 minutes.
import { PUSH_SECRET, SITE_URL } from "../../lib/push-config";

export default async () => {
  const base = (process.env.URL || SITE_URL).replace(/\/+$/, "");
  try {
    const res = await fetch(base + "/api/push/reminders?key=" + encodeURIComponent(PUSH_SECRET), { cache: "no-store" });
    console.log("[order-reminders]", res.status, (await res.text()).slice(0, 300));
  } catch (e) {
    console.error("[order-reminders] request failed", e instanceof Error ? e.message : e);
  }
};

export const config = { schedule: "*/15 * * * *" };
