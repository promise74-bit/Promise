import { lagosHour, pickPromo, withinCaps } from '@/lib/promo-messages';
import { sendPushToUser, type PushOptions, type PushPayload } from '@/lib/push';

type SendFn = (admin: any, userId: string, payload: PushPayload, opts?: PushOptions) => Promise<number>;
export type PromoRun = { now?: Date; rand?: () => number; probability?: number; dry?: boolean; forceUserId?: string; maxUsers?: number; send?: SendFn };

const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const QUIET_FROM = 20, QUIET_UNTIL = 9; // no promos from 8pm to 9am Lagos time

/** One scheduled run: each opted-in person is drawn at random, checked against the limits, then sent one fitting message. */
export async function runPromoCycle(admin: any, run: PromoRun = {}) {
  const now = run.now ?? new Date(), rand = run.rand ?? Math.random, send = run.send ?? sendPushToUser;
  const p = run.probability ?? 0.06, forced = !!run.forceUserId;
  const out = { quiet: false, optedIn: 0, drawn: 0, cappedOut: 0, noMessage: 0, sent: 0, dry: !!run.dry, plan: [] as { userId: string; template: string }[] };

  const hour = lagosHour(now);
  if (!forced && (hour >= QUIET_FROM || hour < QUIET_UNTIL)) return { ...out, quiet: true };

  let q = admin.from('push_subscriptions').select('user_id').eq('promos', true).limit(20000);
  if (forced) q = q.eq('user_id', run.forceUserId);
  const { data: subs, error } = await q;
  if (error) throw new Error('Could not read subscribers: ' + error.message);
  const everyone: string[] = Array.from(new Set<string>((subs || []).map((s: any) => s.user_id)));
  out.optedIn = everyone.length;

  // Random draw: each person has a small chance each run, so messages land at unpredictable times.
  let chosen = forced ? everyone : everyone.filter(() => rand() < p);
  chosen = chosen.sort(() => rand() - 0.5).slice(0, run.maxUsers ?? 400);
  out.drawn = chosen.length;
  if (!chosen.length) return out;

  const sentLog = new Map<string, { id: string; at: Date }[]>(), active = new Set<string>(), names = new Map<string, string>();
  for (const ids of chunk(chosen, 150)) {
    const [logs, orders, profiles] = await Promise.all([
      admin.from('promo_push_log').select('user_id,template_id,sent_at').in('user_id', ids).gte('sent_at', new Date(now.getTime() - 14 * 86400_000).toISOString()),
      admin.from('orders').select('customer_id').in('customer_id', ids).gte('created_at', new Date(now.getTime() - 14 * 86400_000).toISOString()),
      admin.from('profiles').select('id,full_name').in('id', ids),
    ]);
    if (logs.error) throw new Error('Could not read the promo log (has the promo SQL been run?): ' + logs.error.message);
    for (const l of logs.data || []) sentLog.set(l.user_id, [...(sentLog.get(l.user_id) || []), { id: l.template_id, at: new Date(l.sent_at) }]);
    for (const o of orders.data || []) active.add(o.customer_id);
    for (const pr of profiles.data || []) if (pr.full_name) names.set(pr.id, pr.full_name);
  }

  const todo: { userId: string; payload: PushPayload; template: string }[] = [];
  for (const userId of chosen) {
    const history = (sentLog.get(userId) || []).sort((a, b) => b.at.getTime() - a.at.getTime());
    if (!forced && !withinCaps(history.map(h => h.at), now)) { out.cappedOut++; continue; }
    const m = pickPromo({ name: names.get(userId), now, inactive: !active.has(userId), recentIds: history.map(h => h.id) }, rand);
    if (!m) { out.noMessage++; continue; }
    todo.push({ userId, template: m.id, payload: { title: m.title, body: m.text, url: m.url, tag: 'pcr-promo' } });
  }
  out.plan = todo.map(t => ({ userId: t.userId, template: t.template }));
  if (run.dry) return out;

  // Gentle delivery: low urgency, stays queued for 6 hours if the phone is off.
  for (const batch of chunk(todo, 8)) {
    await Promise.all(batch.map(async t => {
      const n = await send(admin, t.userId, t.payload, { promoOnly: true, ttl: 6 * 3600, urgency: 'low' }).catch(() => 0);
      if (n > 0) { out.sent++; await admin.from('promo_push_log').insert({ user_id: t.userId, template_id: t.template }); }
    }));
  }
  return out;
}
