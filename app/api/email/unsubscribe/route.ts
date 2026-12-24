import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { verifyUnsubToken } from '@/lib/email-unsub';

export const dynamic = 'force-dynamic';

const page = (title: string, body: string) => new NextResponse(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="margin:0;background:#f3f4f6;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif"><div style="max-width:440px;margin:12vh auto;background:#fff;border-radius:16px;padding:28px;text-align:center;color:#1f2937"><h1 style="font-size:20px;margin:0 0 10px">${title}</h1><p style="line-height:1.6;margin:0 0 18px">${body}</p></div></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });

async function apply(request: Request) {
  const u = new URL(request.url);
  const id = u.searchParams.get('u') || '', t = u.searchParams.get('t') || '';
  if (!/^[0-9a-f-]{36}$/i.test(id) || !verifyUnsubToken(id, t)) return { ok: false as const };
  const admin = createAdminClient();
  const back = u.searchParams.get('action') === 'resubscribe';
  const { error } = back ? await admin.from('email_optouts').delete().eq('user_id', id) : await admin.from('email_optouts').upsert({ user_id: id }, { onConflict: 'user_id' });
  if (error) { console.error('[unsubscribe] failed', error.message); return { ok: false as const }; }
  return { ok: true as const, back, base: `${u.origin}${u.pathname}?u=${encodeURIComponent(id)}&t=${encodeURIComponent(t)}` };
}

// Tapping the link in an email.
export async function GET(request: Request) {
  const r = await apply(request);
  if (!r.ok) return page('This link is not valid', 'It may have expired or been copied incorrectly. You can also reply to any of our emails and we will remove you.');
  return r.back
    ? page('Daily emails are back on', `You will get our daily tips again. <br><br><a href="${r.base}" style="color:#0757d5">Unsubscribe again</a>`)
    : page('You are unsubscribed', `You will no longer get our daily emails. You will still receive important emails about your payments and orders.<br><br><a href="${r.base}&action=resubscribe" style="color:#0757d5">Changed your mind? Turn them back on</a>`);
}

// One-click unsubscribe used by Gmail, Outlook and Apple Mail (List-Unsubscribe-Post).
export async function POST(request: Request) {
  const r = await apply(request);
  return NextResponse.json({ ok: r.ok }, { status: r.ok ? 200 : 400 });
}
