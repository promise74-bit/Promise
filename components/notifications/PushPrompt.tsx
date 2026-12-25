'use client';

import { useEffect, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { currentSubscription, enablePush, getPromos, pushSupported, setPromos } from '@/lib/push-client';

const DISMISSED = 'pcr-push-dismissed', ASKED = 'pcr-promo-asked';
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

// A polite, dismissible banner. Two cases:
//  1. Alerts are off: invite them to turn on payment/order alerts (and tips & offers).
//  2. Alerts are on but they have not been asked about tips & offers yet: ask once.
// Never shown when the browser has blocked notifications, and "Maybe later" hides it for a week.
export default function PushPrompt() {
  const [mode, setMode] = useState<'none' | 'enable' | 'promos'>('none');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [done, setDone] = useState('');

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      if (!pushSupported() || Notification.permission === 'denied') return;
      const sub = await currentSubscription();
      if (!sub || Notification.permission !== 'granted') {
        if (Date.now() - Number(read(DISMISSED) || 0) < 7 * 86400_000) return;
        timer = setTimeout(() => setMode('enable'), 3500);
        return;
      }
      if (read(ASKED)) return;
      const promos = await getPromos(sub.endpoint);
      if (promos === false) setMode('promos'); else if (promos === true) write(ASKED, '1');
    })().catch(() => { /* a prompt must never break the page */ });
    return () => { if (timer) clearTimeout(timer); };
  }, []);

  async function yes() {
    setBusy(true); setError('');
    try {
      if (mode === 'enable') {
        const r = await enablePush(true);
        if (r === 'denied') { setMode('none'); setBusy(false); return; }
        if (r === 'off') { setBusy(false); return; }
      } else {
        const sub = await currentSubscription();
        if (!sub || !(await setPromos(sub.endpoint, true))) throw new Error('Could not save your choice.');
      }
      write(ASKED, '1'); setDone('You are all set. You can change this any time in Notifications.'); setMode('none');
    } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.'); }
    setBusy(false);
  }
  function no() {
    if (mode === 'enable') write(DISMISSED, String(Date.now())); else write(ASKED, '1');
    setMode('none');
  }

  if (done) return <p role="status" className="glass-lite mb-4 rounded-2xl px-4 py-3 text-sm font-semibold text-emerald-700">{done}</p>;
  if (mode === 'none') return null;
  return (
    <div role="region" aria-label="Notification settings" className="glass-lite bot-msg relative mb-4 flex items-start gap-3 rounded-2xl p-4">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#2f7bff] to-[#0757d5] text-white"><BellRing size={18} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-black">{mode === 'enable' ? 'Never miss a payment or an order update' : 'Want tips & offers too?'}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{mode === 'enable' ? 'Get instant alerts for payments, wallet changes and orders, plus useful tips and reminders, about 3 a day between 9am and 8pm.' : 'We will send useful tips and reminders about data, airtime and bills, about 3 a day between 9am and 8pm.'}</p>
        {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={yes} disabled={busy} className="rounded-xl bg-[#0757d5] px-4 py-2 text-xs font-bold text-white disabled:opacity-60">{busy ? 'One moment…' : mode === 'enable' ? 'Turn on alerts' : 'Yes, send them'}</button>
          <button onClick={no} disabled={busy} className="rounded-xl border border-white/80 bg-white/60 px-4 py-2 text-xs font-bold text-slate-700">{mode === 'enable' ? 'Maybe later' : 'No thanks'}</button>
        </div>
      </div>
      <button onClick={no} aria-label="Dismiss" className="rounded-lg p-1 text-slate-400 hover:bg-white/60"><X size={16} /></button>
    </div>
  );
}
