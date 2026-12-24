import crypto from 'crypto';
import { getSiteUrl } from '@/lib/brevo';

// Unsubscribe links are signed with the server's existing Supabase service key (never exposed), so nobody can forge them.
function secret() {
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!k) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set.');
  return k;
}
export const unsubToken = (userId: string) => crypto.createHmac('sha256', secret()).update('unsub:' + userId).digest('hex').slice(0, 32);
export function verifyUnsubToken(userId: string, token: string) {
  const a = Buffer.from(unsubToken(userId)), b = Buffer.from(String(token || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export const unsubUrl = (userId: string, request?: Request) => `${getSiteUrl(request)}/api/email/unsubscribe?u=${encodeURIComponent(userId)}&t=${unsubToken(userId)}`;
