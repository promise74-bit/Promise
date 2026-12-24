import type { Metadata } from 'next';
/** The 1200x630 share copy stored next to each photo. Kept here (no server-only imports) so browser code can use this file. */
export const shareUrl = (u: string) => u.replace(/\.jpg$/, '-share.jpg');

export const UPDATE_CATEGORIES = { school: 'School update', news: 'News', notice: 'Notice' } as const;
export type UpdateCategory = keyof typeof UPDATE_CATEGORIES;
export type UpdateRow = { id: string; title: string; body: string; category: UpdateCategory; link_url: string | null; pinned: boolean; published: boolean; created_at: string; images: string[] };

export const categoryTone = (c: string) => c === 'school' ? 'bg-blue-100 text-blue-700' : c === 'notice' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700';

/** Only same-site paths and https links are allowed, so an update can never carry a javascript: or look-alike link. */
export function safeLink(v: unknown): string | null {
  const s = String(v ?? '').trim();
  if (!s) return null;
  if (s.startsWith('/') && !s.startsWith('//')) return s.slice(0, 300);
  try { const u = new URL(s); return u.protocol === 'https:' ? u.toString().slice(0, 300) : null; } catch { return null; }
}

const COLS = 'id,title,body,category,link_url,pinned,published,created_at';
// Works before and after the "images" column exists, so the site never breaks if the SQL has not been run yet.
async function run(build: (cols: string) => any) {
  let r = await build(COLS + ',images');
  if (r.error && /images/i.test(r.error.message || '')) r = await build(COLS);
  return r;
}
const norm = (r: any): UpdateRow => ({ ...r, images: Array.isArray(r.images) ? r.images.filter((x: unknown) => typeof x === 'string') : [] });

export async function getPublishedUpdates(admin: any, limit = 30): Promise<UpdateRow[]> {
  try {
    const r = await run(cols => admin.from('updates').select(cols).eq('published', true).order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(limit));
    return r.error ? [] : (r.data ?? []).map(norm);
  } catch { return []; }
}
export async function getAllUpdates(admin: any): Promise<{ rows: UpdateRow[]; error: string | null }> {
  const r = await run(cols => admin.from('updates').select(cols).order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(200));
  return { rows: (r.data ?? []).map(norm), error: r.error?.message ?? null };
}
/** One published post by id, or null (drafts and unknown ids both give null). */
export async function getUpdate(admin: any, id: string): Promise<UpdateRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const r = await run(cols => admin.from('updates').select(cols).eq('id', id).eq('published', true).maybeSingle());
    return r.error || !r.data ? null : norm(r.data);
  } catch { return null; }
}

/** First sentence-ish chunk of a post for link previews: links removed, whitespace collapsed, cut on a word. */
export function excerpt(body: string, max = 200): string {
  const t = body.replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max), sp = cut.lastIndexOf(' ');
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.\-]+$/, '') + '…';
}

/** What Facebook, WhatsApp, X and Google read when someone shares the link to a post. */
export function postMetadata(u: UpdateRow, siteUrl: string): Metadata {
  const url = `${siteUrl}/updates/${u.id}`;
  const description = excerpt(u.body) || 'News and updates from Promise Computer Research.';
  const cover = u.images[0] ? shareUrl(u.images[0]) : null;
  const image = cover ?? `${siteUrl}/og-image.jpg`;
  return {
    title: u.title, description, alternates: { canonical: url },
    openGraph: { type: 'article', url, siteName: 'Promise Computer Research', locale: 'en_NG', title: u.title, description, publishedTime: u.created_at, images: [cover ? { url: image, width: 1200, height: 630, alt: u.title } : { url: image, alt: u.title }] },
    twitter: { card: 'summary_large_image', title: u.title, description, images: [image] },
  };
}
