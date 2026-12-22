import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { runPromoCycle } from '@/lib/promo-push';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Called by the scheduled function (netlify/functions/promo-push.mts) a few times a day.
// Protected by PROMO_PUSH_KEY from the environment. If it is not set, this endpoint stays switched off.
//   ?dry=1        show who would get what, send nothing
//   ?to=<email>   send one promo to that customer now (for testing; ignores quiet hours, limits and the random draw)
//   ?p=0.2        override the per-run chance (default 0.06, or PROMO_PUSH_PROBABILITY)
export async function GET(request: Request) {
  const want = process.env.PROMO_PUSH_KEY || '';
  if (want.length < 16) return NextResponse.json({ error: 'Promo notifications are not configured (set PROMO_PUSH_KEY).' }, { status: 503 });
  const url = new URL(request.url);
  const given = Buffer.from(url.searchParams.get('key') || ''), w = Buffer.from(want);
  if (given.length !== w.length || !crypto.timingSafeEqual(given, w)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const admin = createAdminClient();
    let forceUserId: string | undefined;
    const to = (url.searchParams.get('to') || '').trim().toLowerCase();
    if (to) {
      for (let page = 1; page <= 20 && !forceUserId; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) throw error;
        forceUserId = data.users.find(u => u.email?.toLowerCase() === to)?.id;
        if (data.users.length < 1000) break;
      }
      if (!forceUserId) return NextResponse.json({ error: 'No customer with that email.' }, { status: 404 });
    }
    const pRaw = Number(url.searchParams.get('p') ?? process.env.PROMO_PUSH_PROBABILITY ?? '');
    const result = await runPromoCycle(admin, { dry: url.searchParams.get('dry') === '1', forceUserId, probability: Number.isFinite(pRaw) && pRaw > 0 && pRaw <= 1 ? pRaw : undefined });
    return NextResponse.json({ ok: true, ...result, plan: result.plan.length > 20 ? result.plan.slice(0, 20) : result.plan });
  } catch (e) {
    console.error('[promo-push] failed', e instanceof Error ? e.message : e);
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Promo run failed' }, { status: 500 });
  }
}
