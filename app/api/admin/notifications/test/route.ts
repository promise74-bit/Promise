import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendPushToUser } from '@/lib/push';
import { sendEmail, getSiteUrl } from '@/lib/brevo';
import { unsubUrl } from '@/lib/email-unsub';
import { DAILY_ITEMS, DESIGNS, renderDaily, type DailyDesign } from '@/lib/daily-email';
import { lagosDate } from '@/lib/promo-messages';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from('profiles').select('role,full_name').eq('id', user.id).maybeSingle();
  return profile?.role === 'admin' ? { id: user.id, email: user.email || '', name: profile.full_name as string | null } : null;
}

// Admin-only self-tests that send to the admin's own phone and inbox, so problems are visible instead of silent.
export async function POST(request: Request) {
  const me = await requireAdmin();
  if (!me) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const admin = createAdminClient();
  try {
    if (body.action === 'push') {
      const results: { host: string; status: string }[] = [];
      const sent = await sendPushToUser(admin, me.id, { title: 'Test notification ✅', body: 'If you can read this, push notifications work on this device.', url: '/admin/notifications', tag: 'pcr-test' }, { kind: 'test', log: 'always', results });
      return NextResponse.json({ ok: true, devices: results.length, sent, results });
    }
    if (body.action === 'trigger') {
      // Creates a normal in-app notification. The database trigger should then call our server, which sends the push.
      const t0 = new Date(Date.now() - 2000).toISOString();
      const ins = await admin.from('notifications').insert({ user_id: me.id, title: 'Database test 🔔', message: 'This arrived through the database trigger, the same path payment and order alerts use.' });
      if (ins.error) return NextResponse.json({ ok: false, error: 'Could not create the test notification: ' + ins.error.message });
      for (let i = 0; i < 8; i++) {
        await new Promise(r => setTimeout(r, 1000));
        const { data } = await admin.from('message_log').select('status,recipient,detail').eq('channel', 'push').eq('user_id', me.id).gte('created_at', t0).like('detail', '%via trigger%').order('created_at', { ascending: false }).limit(1);
        if (data?.length) return NextResponse.json({ ok: true, arrived: true, status: data[0].status, recipient: data[0].recipient, detail: data[0].detail });
      }
      return NextResponse.json({ ok: true, arrived: false });
    }
    if (body.action === 'email') {
      const design: DailyDesign = DESIGNS.includes(body.design) ? body.design : 'note';
      const item = DAILY_ITEMS[Math.floor(Math.random() * DAILY_ITEMS.length)];
      const { data: w } = await admin.from('wallets').select('balance').eq('user_id', me.id).maybeSingle();
      const siteUrl = getSiteUrl(request), brand = process.env.BREVO_SENDER_NAME?.trim() || 'Promise Computer Research';
      const unsub = unsubUrl(me.id, request);
      const mail = renderDaily({ design, item, name: me.name, status: design === 'status' ? { balance: Number(w?.balance || 0), inProgress: 1, awaitingPayment: 0 } : undefined, siteUrl, unsub, brand });
      await sendEmail({ to: me.email, toName: me.name || undefined, subject: '[Test] ' + mail.subject, html: mail.html, text: mail.text, replyTo: process.env.BREVO_SENDER_EMAIL?.trim(), tags: ['test'], kind: 'test-email', userId: me.id, logDetail: `design:${design} ${lagosDate(new Date())}`,
        headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } });
      return NextResponse.json({ ok: true, to: me.email, design, subject: mail.subject });
    }
    return NextResponse.json({ error: 'Unknown test.' }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : 'Test failed' });
  }
}
