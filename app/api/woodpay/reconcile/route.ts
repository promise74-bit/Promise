import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { fulfillOrder } from '@/lib/woodpay';
import { PUSH_SECRET } from '@/lib/push-config';

export const dynamic = 'force-dynamic';

// Re-checks WoodPay orders that are stuck on "pending" (timeouts, slow providers, customer closed the page).
// fulfillOrder is idempotent: with an existing provider transaction it asks WoodPay for the status instead of buying again,
// and refunds the wallet when WoodPay reports a definite failure.
// Called every 10 minutes by netlify/functions/woodpay-reconcile.mts. You can also point an uptime monitor at
// https://<your-domain>/api/woodpay/reconcile?key=<PUSH_SECRET>
const MIN_AGE_MS = 5 * 60 * 1000;
const MAX_AGE_MS = 3 * 24 * 3600 * 1000;
const BUDGET_MS = 15000;

export async function GET(request: Request) {
  const given = Buffer.from(new URL(request.url).searchParams.get('key') || ''), want = Buffer.from(PUSH_SECRET);
  if (given.length !== want.length || !crypto.timingSafeEqual(given, want)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const started = Date.now();
  const admin = createAdminClient();
  const { data, error } = await admin.from('provider_transactions').select('order_id,created_at')
    .eq('provider', 'woodpay').eq('status', 'pending')
    .lt('created_at', new Date(Date.now() - MIN_AGE_MS).toISOString())
    .gt('created_at', new Date(Date.now() - MAX_AGE_MS).toISOString())
    .order('created_at', { ascending: true }).limit(25);
  if (error) { console.error('[woodpay-reconcile] query failed', error.message); return NextResponse.json({ error: 'Query failed' }, { status: 500 }); }

  const orderIds = Array.from(new Set((data || []).map((r: any) => String(r.order_id)).filter(Boolean)));
  const results: { order: string; status: string }[] = [];
  for (const id of orderIds) {
    if (Date.now() - started > BUDGET_MS) break;
    try { const r: any = await fulfillOrder(id); results.push({ order: id, status: String(r?.status || 'unknown') }); }
    catch (e) { console.error('[woodpay-reconcile] order failed', id, e instanceof Error ? e.message : e); results.push({ order: id, status: 'error' }); }
  }
  return NextResponse.json({ ok: true, found: orderIds.length, checked: results.length, results });
}
