// Netlify scheduled function: every 10 minutes, re-check WoodPay orders stuck on "pending".
import { PUSH_SECRET, SITE_URL } from "../../lib/push-config";

export default async () => {
  const base = (process.env.URL || SITE_URL).replace(/\/+$/, "");
  try {
    const res = await fetch(base + "/api/woodpay/reconcile?key=" + encodeURIComponent(PUSH_SECRET), { cache: "no-store" });
    console.log("[woodpay-reconcile]", res.status, (await res.text()).slice(0, 500));
  } catch (e) {
    console.error("[woodpay-reconcile] request failed", e instanceof Error ? e.message : e);
  }
};

export const config = { schedule: "*/10 * * * *" };
