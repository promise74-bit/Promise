import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendPushToUser } from '@/lib/push';

export const dynamic = 'force-dynamic';

async function currentUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'You must be logged in.' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const sub = body.subscription;
  const endpoint = String(sub?.endpoint || ''), p256dh = String(sub?.keys?.p256dh || ''), auth = String(sub?.keys?.auth || '');
  if (!/^https:\/\//.test(endpoint) || !p256dh || !auth) return NextResponse.json({ error: 'Invalid subscription.' }, { status: 400 });
  const admin = createAdminClient();
  const { data: existing } = await admin.from('push_subscriptions').select('id').eq('endpoint', endpoint).maybeSingle();
  const row = { user_id: user.id, endpoint, p256dh, auth, user_agent: String(request.headers.get('user-agent') || '').slice(0, 200) };
  // Only set "promos" when the person chose; re-subscribing must not overwrite an earlier choice.
  const withPromos = typeof body.promos === 'boolean' ? { ...row, promos: body.promos } : row;
  let { error } = await admin.from('push_subscriptions').upsert(withPromos, { onConflict: 'endpoint' });
  if (error && /promos/i.test(error.message)) ({ error } = await admin.from('push_subscriptions').upsert(row, { onConflict: 'endpoint' })); // SQL not run yet
  if (error) { console.error('[push] subscribe failed', error.message); return NextResponse.json({ error: 'Could not enable notifications.' }, { status: 500 }); }
  // A short hello on this device confirms it works. Only for brand-new devices.
  if (!existing) {
    await sendPushToUser(admin, user.id, { title: 'Alerts are on 🎉', body: 'We will tell you about payments and orders' + (body.promos ? ', plus useful tips and reminders.' : '.'), url: '/dashboard/notifications', tag: 'pcr-welcome' }, { endpoint, ttl: 600, kind: 'welcome' }).catch(() => 0);
  }
  return NextResponse.json({ ok: true });
}

// Is this device getting tips & offers?
export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'You must be logged in.' }, { status: 401 });
  const endpoint = new URL(request.url).searchParams.get('endpoint') || '';
  const { data, error } = await createAdminClient().from('push_subscriptions').select('promos').eq('user_id', user.id).eq('endpoint', endpoint).maybeSingle();
  if (error) return NextResponse.json({ promos: null });
  return NextResponse.json({ promos: data ? Boolean((data as any).promos) : null });
}

// Turn tips & offers on or off for this device.
export async function PATCH(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'You must be logged in.' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  if (typeof body.promos !== 'boolean') return NextResponse.json({ error: 'Choose on or off.' }, { status: 400 });
  const { error } = await createAdminClient().from('push_subscriptions').update({ promos: body.promos }).eq('user_id', user.id).eq('endpoint', String(body.endpoint || ''));
  if (error) { console.error('[push] prefs failed', error.message); return NextResponse.json({ error: 'Could not save your choice.' }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'You must be logged in.' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  await createAdminClient().from('push_subscriptions').delete().eq('user_id', user.id).eq('endpoint', String(body.endpoint || ''));
  return NextResponse.json({ ok: true });
}
