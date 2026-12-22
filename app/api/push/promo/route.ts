import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { runPromoCycle } from '@/lib/promo-push';
import { PUSH_SECRET } from '@/lib/push-config';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Called every 30 minutes by netlify/functions/promo-push.mts. Same shared secret as the other push routes.
//   ?key=<PUSH_SECRET>&dry=1   show who would get what right now, send nothing
export async function GET(request: Request) {
  const url = new URL(request.url);
  const given = Buffer.from(url.searchParams.get('key') || ''), want = Buffer.from(PUSH_SECRET);
  if (given.length !== want.length || !crypto.timingSafeEqual(given, want)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  try {
    const result = await runPromoCycle(createAdminClient(), { dry: url.searchParams.get('dry') === '1' });
    return NextResponse.json({ ok: true, ...result, plan: result.plan.slice(0, 20) });
  } catch (e) {
    console.error('[promo-push] failed', e instanceof Error ? e.message : e);
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Promo run failed' }, { status: 500 });
  }
}
