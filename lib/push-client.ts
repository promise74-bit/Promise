// Browser-side helpers shared by the push toggle and the opt-in prompt.
import { VAPID_PUBLIC_KEY } from '@/lib/push-public';

const toKey = (b64: string) => { const p = '='.repeat((4 - (b64.length % 4)) % 4); const raw = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, c => c.charCodeAt(0)); };

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) || null;
}

/** Asks for permission, subscribes this device and saves it. `promos` = also send occasional tips & offers. */
export async function enablePush(promos: boolean): Promise<'on' | 'off' | 'denied'> {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off';
  const reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.register('/sw.js'));
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(VAPID_PUBLIC_KEY) }));
  const r = await fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON(), promos }) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Could not enable notifications.');
  return 'on';
}

export async function getPromos(endpoint: string): Promise<boolean | null> {
  const r = await fetch('/api/push/subscribe?endpoint=' + encodeURIComponent(endpoint)).catch(() => null);
  if (!r || !r.ok) return null;
  const b = await r.json().catch(() => null);
  return typeof b?.promos === 'boolean' ? b.promos : null;
}

export async function setPromos(endpoint: string, promos: boolean): Promise<boolean> {
  const r = await fetch('/api/push/subscribe', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint, promos }) }).catch(() => null);
  return !!r?.ok;
}
