'use client';

import { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { currentSubscription, enablePush, getPromos, pushSupported, setPromos } from '@/lib/push-client';

export default function PushToggle() {
  const [state, setState] = useState<'checking' | 'unsupported' | 'denied' | 'off' | 'on'>('checking');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [promos, setPromosOn] = useState<boolean | null>(null);
  const isIos = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

  useEffect(() => {
    (async () => {
      if (!pushSupported()) return setState('unsupported');
      if (Notification.permission === 'denied') return setState('denied');
      const sub = await currentSubscription();
      if (sub && Notification.permission === 'granted') { setState('on'); setPromosOn(await getPromos(sub.endpoint)); } else setState('off');
    })().catch(() => setState('unsupported'));
  }, []);

  async function enable() {
    setBusy(true); setError('');
    try {
      const r = await enablePush(true);
      if (r !== 'on') setState(r);
      else { setState('on'); const sub = await currentSubscription(); setPromosOn(sub ? await getPromos(sub.endpoint) : null); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not enable notifications.'); }
    setBusy(false);
  }
  async function disable() {
    setBusy(true);
    try {
      const sub = await currentSubscription();
      if (sub) { await fetch('/api/push/subscribe', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }); await sub.unsubscribe(); }
      setState('off'); setPromosOn(null);
    } catch { /* ignore */ }
    setBusy(false);
  }
  async function togglePromos(next: boolean) {
    setError('');
    const sub = await currentSubscription();
    if (sub && (await setPromos(sub.endpoint, next))) { setPromosOn(next); try { localStorage.setItem('pcr-promo-asked', '1'); } catch { /* ignore */ } }
    else setError('Could not save your choice. Please try again.');
  }

  if (state === 'checking') return null;
  const note = state === 'unsupported' ? (isIos ? 'On iPhone: tap Share, then "Add to Home Screen", open the app from your Home Screen, then come back here to turn on alerts.' : 'This browser does not support push notifications.')
    : state === 'denied' ? 'Notifications are blocked for this site. Allow them in your browser settings to turn this on.'
    : state === 'on' ? 'You will get an alert on this device for payments, wallet changes and order updates.' : 'Get an instant alert on this device for payments, wallet changes and order updates, plus useful tips and reminders.';
  return (
    <div className="glass-lite mt-5 rounded-2xl p-4">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#0757d5] text-white"><BellRing size={18} /></span>
        <div className="min-w-0 flex-1"><p className="text-sm font-black">{state === 'on' ? 'Push alerts are on' : 'Turn on push alerts'}</p><p className="text-xs text-slate-600">{note}</p>{error && <p className="mt-1 text-xs text-red-600">{error}</p>}</div>
        {state === 'off' && <button onClick={enable} disabled={busy} className="shrink-0 rounded-xl bg-[#0757d5] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{busy ? '…' : 'Turn on'}</button>}
        {state === 'on' && <button onClick={disable} disabled={busy} className="shrink-0 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold disabled:opacity-60">Turn off</button>}
      </div>
      {state === 'on' && promos !== null && (
        <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-xl bg-white/60 p-3 text-sm">
          <input type="checkbox" checked={promos} onChange={e => togglePromos(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0757d5]" />
          <span><b>Tips &amp; offers</b><span className="block text-xs text-slate-600">Useful tips and reminders about data, airtime and bills, about 3 a day between 9am and 8pm. Payment and order alerts are not affected.</span></span>
        </label>
      )}
    </div>
  );
}
