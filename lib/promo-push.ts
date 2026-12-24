import { dailySlots, lagos, lagosDate, lagosHour, pickPromo, PROMOS_PER_DAY, slotInstant } from '@/lib/promo-messages';
import { sendPushToUser, type PushOptions, type PushPayload } from '@/lib/push';

type SendFn = (admin: any, userId: string, payload: PushPayload, opts?: PushOptions) => Promise<number>;
export type PromoRun = { now?: Date; rand?: () => number; dry?: boolean; send?: SendFn };

const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

/**
 * Runs every 30 minutes (9:00 to 19:30 Lagos). Every opted-in customer gets 3 messages a day, each at a random
 * half-hour of their own (see dailySlots). A run sends to people whose slot is now, or was missed by the previous run,
 * and who have not yet received a message since that slot began. Hard stop at 3 a day and never at night.
 */
export async function runPromoCycle(admin: any, run: PromoRun = {}) {
  const now = run.now ?? new Date(), rand = run.rand ?? Math.random, send = run.send ?? sendPushToUser;
  const out = { quiet: false, optedIn: 0, due: 0, alreadySent: 0, noMessage: 0, sent: 0, dry: !!run.dry, plan: [] as { userId: string; template: string }[] };

  const hour = lagosHour(now);
  if (hour >= 20 || hour < 9) return { ...out, quiet: true };

  const { data: subs, error } = await admin.from('push_subscriptions').select('user_id').eq('promos', true).limit(20000);
  if (error) throw new Error('Could not read subscribers: ' + error.message);
  const everyone: string[] = Array.from(new Set<string>((subs || []).map((s: any) => s.user_id)));
  out.optedIn = everyone.length;

  const dateKey = lagosDate(now), l = lagos(now), nowMin = l.getUTCHours() * 60 + l.getUTCMinutes();
  // Whose slot is now (or was the previous half-hour, in case a run was missed)?
  const dueSlot = new Map<string, number>();
  for (const id of everyone) {
    const slot = dailySlots(id, dateKey).filter(m => m <= nowMin && m > nowMin - 60).pop();
    if (slot !== undefined) dueSlot.set(id, slot);
  }
  const ids = Array.from(dueSlot.keys());
  out.due = ids.length;
  if (!ids.length) return out;

  const dayStart = slotInstant(dateKey, 0), since = new Date(now.getTime() - 5 * 86400_000);
  const logsBy = new Map<string, { id: string; at: Date }[]>(), active = new Set<string>(), names = new Map<string, string>();
  for (const part of chunk(ids, 150)) {
    const [logs, orders, profiles] = await Promise.all([
      admin.from('promo_push_log').select('user_id,template_id,sent_at').in('user_id', part).gte('sent_at', since.toISOString()),
      admin.from('orders').select('customer_id').in('customer_id', part).gte('created_at', new Date(now.getTime() - 14 * 86400_000).toISOString()),
      admin.from('profiles').select('id,full_name').in('id', part),
    ]);
    if (logs.error) throw new Error('Could not read the promo log (has the promo SQL been run?): ' + logs.error.message);
    for (const x of logs.data || []) logsBy.set(x.user_id, [...(logsBy.get(x.user_id) || []), { id: x.template_id, at: new Date(x.sent_at) }]);
    for (const o of orders.data || []) active.add(o.customer_id);
    for (const pr of profiles.data || []) if (pr.full_name) names.set(pr.id, pr.full_name);
  }

  const todo: { userId: string; payload: PushPayload; template: string }[] = [];
  for (const userId of ids) {
    const history = (logsBy.get(userId) || []).sort((a, b) => b.at.getTime() - a.at.getTime());
    const today = history.filter(h => h.at >= dayStart).length;
    const slotStart = slotInstant(dateKey, dueSlot.get(userId)!);
    // Skip if this slot was already served (a message since the slot began) or the day's limit is reached.
    if (today >= PROMOS_PER_DAY || history.some(h => h.at >= slotStart)) { out.alreadySent++; continue; }
    const m = pickPromo({ name: names.get(userId), now, inactive: !active.has(userId), recentIds: history.map(h => h.id) }, rand);
    if (!m) { out.noMessage++; continue; }
    todo.push({ userId, template: m.id, payload: { title: m.title, body: m.text, url: m.url, tag: 'pcr-promo' } });
  }
  out.plan = todo.map(t => ({ userId: t.userId, template: t.template }));
  if (run.dry) return out;

  for (const batch of chunk(todo, 8)) {
    await Promise.all(batch.map(async t => {
      const n = await send(admin, t.userId, t.payload, { promoOnly: true, ttl: 6 * 3600, urgency: 'low', kind: 'promo', note: t.template }).catch(() => 0);
      if (n > 0) { out.sent++; await admin.from('promo_push_log').insert({ user_id: t.userId, template_id: t.template }); }
    }));
  }
  return out;
}
