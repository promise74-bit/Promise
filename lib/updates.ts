export const UPDATE_CATEGORIES = { school: 'School update', news: 'News', notice: 'Notice' } as const;
export type UpdateCategory = keyof typeof UPDATE_CATEGORIES;
export type UpdateRow = { id: string; title: string; body: string; category: UpdateCategory; link_url: string | null; pinned: boolean; published: boolean; created_at: string };

export const categoryTone = (c: string) => c === 'school' ? 'bg-blue-100 text-blue-700' : c === 'notice' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700';

/** Only same-site paths and https links are allowed, so an update can never carry a javascript: or look-alike link. */
export function safeLink(v: unknown): string | null {
  const s = String(v ?? '').trim();
  if (!s) return null;
  if (s.startsWith('/') && !s.startsWith('//')) return s.slice(0, 300);
  try { const u = new URL(s); return u.protocol === 'https:' ? u.toString().slice(0, 300) : null; } catch { return null; }
}

export async function getPublishedUpdates(admin: any, limit = 30): Promise<UpdateRow[]> {
  try {
    const { data, error } = await admin.from('updates').select('id,title,body,category,link_url,pinned,published,created_at').eq('published', true).order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(limit);
    return error ? [] : (data as UpdateRow[]) ?? [];
  } catch { return []; }
}
