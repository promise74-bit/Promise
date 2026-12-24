import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendPushToUser } from '@/lib/push';
import { PUSH_SECRET } from '@/lib/push-config';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// "Your order is waiting for payment": one push per order, 30 minutes to 12 hours after it was placed and not yet paid.
// Called every 15 minutes by netlify/functions/order-reminders.mts.
export async function GET(request: Request) {
  const given = Buffer.from(new URL(request.url).searchParams.get('key') || ''), want = Buffer.from(PUSH_SECRET);
  if (given.length !== want.length || !crypto.timingSafeEqual(given, want)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  try {
    const admin = createAdminClient(), now = Date.now();
    const { data: orders, error } = await admin.from('orders').select('id,customer_id,reference,amount,created_at,services(title)').eq('status', 'pending').gt('amount', 0)
      .lt('created_at', new Date(now - 30 * 60_000).toISOString()).gt('created_at', new Date(now - 12 * 3600_000).toISOString()).limit(200);
    if (error) throw error;
    const ids = (orders || []).map((o: any) => o.id);
    if (!ids.length) return NextResponse.json({ ok: true, waiting: 0, sent: 0 });
    // Never remind twice for the same order. The log is the memory, so refuse to run without it.
    const done = await admin.from('message_log').select('detail').eq('kind', 'reminder').gte('created_at', new Date(now - 24 * 3600_000).toISOString()).limit(5000);
    if (done.error) throw new Error('message_log SQL has not been run: ' + done.error.message);
    const already = new Set((done.data || []).map((r: any) => String(r.detail || '').replace(/^order:/, '').split(' ')[0]));
    let sent = 0;
    for (const o of (orders || []) as any[]) {
      if (already.has(o.id)) continue;
      const service = (Array.isArray(o.services) ? o.services[0] : o.services)?.title || 'order';
      sent += await sendPushToUser(admin, o.customer_id, { title: 'Your order is waiting 🛒', body: `Your ${service} order (${o.reference}) is not paid yet. Finish paying and we will deliver it.`, url: `/dashboard/orders/${o.id}`, tag: 'pcr-reminder-' + o.id }, { kind: 'reminder', note: 'order:' + o.id, log: 'always', urgency: 'normal', ttl: 6 * 3600 });
    }
    return NextResponse.json({ ok: true, waiting: ids.length, sent });
  } catch (e) {
    console.error('[reminders] failed', e instanceof Error ? e.message : e);
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Reminder run failed' }, { status: 500 });
  }
}
