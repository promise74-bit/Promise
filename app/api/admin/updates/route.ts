import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendPushToUser } from '@/lib/push';
import { UPDATE_CATEGORIES, safeLink } from '@/lib/updates';
import { IMAGE_BUCKET, MAX_IMAGES, isOwnImage, objectPaths } from '@/lib/update-images';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: p } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  return p?.role === 'admin' ? user.id : null;
}

function clean(body: any) {
  const title = String(body.title ?? '').trim(), text = String(body.body ?? '').trim();
  if (title.length < 3 || title.length > 120) return { error: 'The title must be 3 to 120 characters.' };
  if (!text || text.length > 5000) return { error: 'Write the update (up to 5000 characters).' };
  const category = String(body.category || 'news');
  if (!(category in UPDATE_CATEGORIES)) return { error: 'Choose a category.' };
  const raw = String(body.link_url ?? '').trim(), link = safeLink(raw);
  if (raw && !link) return { error: 'The link must start with https:// or be a page on this site, like /services.' };
  const list: unknown[] = Array.isArray(body.images) ? body.images : [];
  if (list.length > MAX_IMAGES) return { error: `You can add up to ${MAX_IMAGES} photos.` };
  if (!list.every(isOwnImage)) return { error: 'One of the photos is not valid. Remove it and upload it again.' };
  return { value: { title, body: text, category, link_url: link, pinned: !!body.pinned, published: body.published !== false, images: Array.from(new Set(list as string[])) } };
}

// Push the new update to every customer who has alerts on (capped per request; the update itself is always saved).
async function notifyEveryone(admin: any, title: string, text: string) {
  const { data } = await admin.from('push_subscriptions').select('user_id').limit(5000);
  const users = Array.from(new Set<string>((data || []).map((r: any) => r.user_id))).slice(0, 600);
  let sent = 0;
  for (let i = 0; i < users.length; i += 10) {
    const counts = await Promise.all(users.slice(i, i + 10).map(u => sendPushToUser(admin, u, { title: ('📢 ' + title).slice(0, 60), body: text.replace(/\s+/g, ' ').slice(0, 110), url: '/dashboard/updates', tag: 'pcr-update' }, { kind: 'update', ttl: 24 * 3600, urgency: 'normal' }).catch(() => 0)));
    sent += counts.filter(c => c > 0).length;
  }
  return { people: users.length, sent };
}

export async function POST(request: Request) {
  const me = await requireAdmin(); if (!me) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  const body = await request.json().catch(() => ({})), c = clean(body);
  if ('error' in c) return NextResponse.json({ error: c.error }, { status: 400 });
  const admin = createAdminClient();
  let { data, error } = await admin.from('updates').insert({ ...c.value, created_by: me }).select('id').single();
  if (error && /images/i.test(error.message)) { // the images column does not exist yet
    if (c.value.images.length) return NextResponse.json({ error: 'Photos need one more database step. Run supabase/migrations/20261225100000_update_images.sql in the Supabase SQL Editor, then try again.' }, { status: 500 });
    const { images: _drop, ...plain } = c.value; ({ data, error } = await admin.from('updates').insert({ ...plain, created_by: me }).select('id').single());
  }
  if (error || !data) return NextResponse.json({ error: /relation .* does not exist|updates/.test(error?.message ?? '') ? 'The updates table does not exist yet. Run supabase/migrations/20261224100000_updates.sql in the Supabase SQL Editor.' : 'Could not save the update.' }, { status: 500 });
  const pushed = body.notify && c.value.published ? await notifyEveryone(admin, c.value.title, c.value.body) : null;
  return NextResponse.json({ ok: true, id: data!.id, pushed });
}

export async function PATCH(request: Request) {
  const me = await requireAdmin(); if (!me) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  const body = await request.json().catch(() => ({})), id = String(body.id || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Unknown update.' }, { status: 400 });
  const admin = createAdminClient();
  if (body.quick) { // pin / unpin / publish / unpublish without resending the whole form
    const patch: any = {}; if (typeof body.pinned === 'boolean') patch.pinned = body.pinned; if (typeof body.published === 'boolean') patch.published = body.published;
    if (!Object.keys(patch).length) return NextResponse.json({ error: 'Nothing to change.' }, { status: 400 });
    const { error } = await admin.from('updates').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id);
    return error ? NextResponse.json({ error: 'Could not save.' }, { status: 500 }) : NextResponse.json({ ok: true });
  }
  const c = clean(body); if ('error' in c) return NextResponse.json({ error: c.error }, { status: 400 });
  let { error } = await admin.from('updates').update({ ...c.value, updated_at: new Date().toISOString() }).eq('id', id);
  if (error && /images/i.test(error.message)) {
    if (c.value.images.length) return NextResponse.json({ error: 'Photos need one more database step. Run supabase/migrations/20261225100000_update_images.sql in the Supabase SQL Editor, then try again.' }, { status: 500 });
    const { images: _drop, ...plain } = c.value; ({ error } = await admin.from('updates').update({ ...plain, updated_at: new Date().toISOString() }).eq('id', id));
  }
  return error ? NextResponse.json({ error: 'Could not save the update.' }, { status: 500 }) : NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const me = await requireAdmin(); if (!me) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  const id = String((await request.json().catch(() => ({}))).id || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Unknown update.' }, { status: 400 });
  const admin = createAdminClient();
  const { data: old } = await admin.from('updates').select('images').eq('id', id).maybeSingle();
  const { error } = await admin.from('updates').delete().eq('id', id);
  if (!error && Array.isArray(old?.images) && old.images.length) await admin.storage.from(IMAGE_BUCKET).remove(old.images.filter(isOwnImage).flatMap(objectPaths)).catch(() => null); // tidy up the files
  return error ? NextResponse.json({ error: 'Could not delete.' }, { status: 500 }) : NextResponse.json({ ok: true });
}
