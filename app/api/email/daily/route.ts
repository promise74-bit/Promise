import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { runDailyEmails } from '@/lib/daily-email';
import { PUSH_SECRET } from '@/lib/push-config';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Called every 10 minutes between 8am and 10am Lagos time by netlify/functions/daily-email.mts.
// Each call sends to the next batch of customers who have not had today's email. ?dry=1 shows a preview and sends nothing.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const given = Buffer.from(url.searchParams.get('key') || ''), want = Buffer.from(PUSH_SECRET);
  if (given.length !== want.length || !crypto.timingSafeEqual(given, want)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  try {
    const admin = createAdminClient();
    const result = await runDailyEmails(admin, { dry: url.searchParams.get('dry') === '1', request });
    // Housekeeping: keep the log to 90 days.
    if (!result.dry) await admin.from('message_log').delete().lt('created_at', new Date(Date.now() - 90 * 86400_000).toISOString());
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    console.error('[daily-email] failed', e instanceof Error ? e.message : e);
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Daily email run failed' }, { status: 500 });
  }
}
