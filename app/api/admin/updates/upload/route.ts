import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { IMAGE_BUCKET, MAX_UPLOAD_BYTES, publicUrl, sniff } from '@/lib/update-images';
import { processImage } from '@/lib/update-image-processing';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

async function isAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data: p } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  return p?.role === 'admin';
}

// Admin uploads one photo. It is checked, re-encoded (metadata removed), and saved twice: full size and a 1200x630 share crop.
export async function POST(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'Choose a photo to upload.' }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: 'That photo is too large. Try a smaller one.' }, { status: 413 });
  const input = Buffer.from(await file.arrayBuffer());
  if (!sniff(input)) return NextResponse.json({ error: 'Only JPG, PNG or WebP photos are allowed.' }, { status: 400 });

  let out; try { out = await processImage(input); } catch { return NextResponse.json({ error: 'That file could not be read as a photo.' }, { status: 400 }); }

  const admin = createAdminClient(), id = crypto.randomUUID();
  const put = async (name: string, data: Buffer) => admin.storage.from(IMAGE_BUCKET).upload(name, data, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
  let r = await put(`${id}.jpg`, out.full);
  if (r.error && /bucket not found/i.test(r.error.message)) { // first ever upload: create the public bucket, then retry
    const made = await admin.storage.createBucket(IMAGE_BUCKET, { public: true, fileSizeLimit: 5 * 1024 * 1024, allowedMimeTypes: ['image/jpeg'] });
    if (made.error && !/already exists/i.test(made.error.message)) { console.error('[updates] bucket failed', made.error.message); return NextResponse.json({ error: 'Could not prepare photo storage.' }, { status: 500 }); }
    r = await put(`${id}.jpg`, out.full);
  }
  if (r.error) { console.error('[updates] upload failed', r.error.message); return NextResponse.json({ error: 'Could not save the photo. Please try again.' }, { status: 500 }); }
  const s = await put(`${id}-share.jpg`, out.share);
  if (s.error) console.error('[updates] share image failed', s.error.message); // the post still works; previews fall back to the full photo
  return NextResponse.json({ ok: true, url: publicUrl(`${id}.jpg`), width: out.width, height: out.height });
}
