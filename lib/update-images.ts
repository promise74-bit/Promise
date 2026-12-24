// Photos on updates. Every upload is re-encoded on the server (never stored as sent), which also strips location data.
// Two files are stored per photo: the full picture (max 1600px wide) and a 1200x630 "share" crop,
// the exact shape Facebook, WhatsApp and X use for link previews.
export const IMAGE_BUCKET = 'update-images';
export const MAX_IMAGES = 6;
export const MAX_UPLOAD_BYTES = 4.5 * 1024 * 1024; // hosting limits request bodies to about 6 MB; the browser shrinks photos first

export function sniff(b: Buffer): 'jpeg' | 'png' | 'webp' | null {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.length > 12 && b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}

const prefix = () => `${(process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '')}/storage/v1/object/public/${IMAGE_BUCKET}/`;
/** Only photos we stored ourselves are accepted on a post, never an arbitrary link. */
export const isOwnImage = (u: unknown): u is string => { const p = prefix(); return typeof u === 'string' && !!process.env.NEXT_PUBLIC_SUPABASE_URL && u.startsWith(p) && /^[0-9a-f-]{36}\.jpg$/.test(u.slice(p.length)); };
export { shareUrl } from '@/lib/updates';
export const objectPaths = (u: string) => { const f = u.slice(prefix().length); return [f, f.replace(/\.jpg$/, '-share.jpg')]; };
export const publicUrl = (file: string) => prefix() + file;
