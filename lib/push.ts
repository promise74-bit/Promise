// Server-only: load the CommonJS module directly.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const webpush: typeof import('web-push') = require('web-push');
import { logMessage } from '@/lib/message-log';
import { VAPID_PRIVATE_KEY, VAPID_PUBLIC_KEY, VAPID_SUBJECT } from '@/lib/push-config';

let ready = false;
function init() { if (!ready) { webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY); ready = true; } }

export type PushPayload = { title: string; body: string; url?: string; tag?: string };
export type PushOptions = { promoOnly?: boolean; endpoint?: string; ttl?: number; urgency?: 'very-low' | 'low' | 'normal' | 'high'; kind?: string; note?: string; log?: 'always'; results?: { host: string; status: string }[] };

// Sends one notification to every device the user enabled. Dead subscriptions (404/410) are removed.
export async function sendPushToUser(admin: any, userId: string, payload: PushPayload, opts: PushOptions = {}) {
  init();
  let q = admin.from('push_subscriptions').select('endpoint,p256dh,auth').eq('user_id', userId);
  if (opts.promoOnly) q = q.eq('promos', true); // tips & offers go only to devices that said yes
  if (opts.endpoint) q = q.eq('endpoint', opts.endpoint);
  const { data: subs } = await q;
  let sent = 0;
  const codes: string[] = [];
  await Promise.all((subs || []).map(async (s: any) => {
    const host = (() => { try { return new URL(s.endpoint).host; } catch { return 'unknown'; } })();
    try {
      const r = await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: opts.ttl ?? 3600, urgency: opts.urgency ?? 'high' });
      sent++; codes.push(String(r.statusCode)); opts.results?.push({ host, status: 'delivered to push service (' + r.statusCode + ')' });
    } catch (e: any) {
      const code = String(e?.statusCode || e?.code || e?.message || 'error').slice(0, 50);
      const gone = e?.statusCode === 404 || e?.statusCode === 410;
      codes.push(gone ? code + ' (device removed)' : code); opts.results?.push({ host, status: gone ? 'device no longer subscribed, removed (' + code + ')' : 'rejected: ' + code + (e?.body ? ' ' + String(e.body).slice(0, 120) : '') });
      if (gone) await admin.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
      else console.error('[push] send failed', e?.statusCode || e?.message, String(e?.body || '').slice(0, 200));
    }
  }));
  const devices = (subs || []).length;
  if (devices || opts.log === 'always') await logMessage({ channel: 'push', kind: opts.kind || 'alert', user_id: userId, recipient: devices ? `${devices} device${devices > 1 ? 's' : ''}` : 'no devices', title: payload.title, status: sent > 0 ? 'sent' : devices ? 'failed' : 'skipped', detail: [opts.note, codes.join(', ')].filter(Boolean).join(' · ') || null });
  return sent;
}
