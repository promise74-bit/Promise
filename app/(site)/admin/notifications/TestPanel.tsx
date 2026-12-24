'use client';

import { useState } from 'react';

type R = { tone: 'ok' | 'bad' | 'info'; lines: string[] };
const DESIGNS = [['note', 'Personal note'], ['tip', 'Tip card'], ['checklist', 'Checklist'], ['spotlight', 'Spotlight'], ['status', 'Account status']] as const;

export default function TestPanel() {
  const [busy, setBusy] = useState(''); const [res, setRes] = useState<Record<string, R>>({}); const [design, setDesign] = useState('note');

  async function run(action: 'push' | 'trigger' | 'email') {
    setBusy(action); setRes(r => ({ ...r, [action]: { tone: 'info', lines: [action === 'trigger' ? 'Waiting up to 8 seconds for the database to call the server…' : 'Sending…'] } }));
    try {
      const r = await fetch('/api/admin/notifications/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, design }) });
      const d = await r.json();
      let out: R;
      if (!r.ok || d.error) out = { tone: 'bad', lines: [d.error || 'Failed.'] };
      else if (action === 'push') out = d.devices === 0
        ? { tone: 'bad', lines: ['No devices are registered for your account.', 'On your phone: open the app, go to Notifications, tap "Turn on" and allow notifications. Then test again.', 'If there is no "Turn on" button, the SQL for push notifications has probably not been run in Supabase.'] }
        : { tone: d.sent > 0 ? 'ok' : 'bad', lines: [`${d.sent} of ${d.devices} device(s) accepted the notification.`, ...d.results.map((x: any) => `• ${x.host}: ${x.status}`), ...(d.sent > 0 ? ['Check your phone now.'] : ['The push service refused it. See the reason above.'])] };
      else if (action === 'trigger') out = d.ok === false ? { tone: 'bad', lines: [d.error] }
        : d.arrived ? { tone: d.status === 'sent' ? 'ok' : 'bad', lines: [d.status === 'sent' ? 'The database trigger works. Payment and order alerts will reach customers.' : `The database reached the server, but delivery to the phone failed (${d.detail}).`] }
        : { tone: 'bad', lines: ['The database did not reach the server within 8 seconds.', 'So payment and order alerts are NOT being pushed. Run supabase/migrations/20261112110000_push_notifications.sql in the Supabase SQL Editor (it turns on pg_net and creates the trigger), then test again.'] };
      else out = d.ok === false ? { tone: 'bad', lines: [d.error] } : { tone: 'ok', lines: [`Sent to ${d.to}.`, `Subject: ${d.subject}`, 'Open it in Gmail to see where it lands (Primary, Promotions or Spam).'] };
      setRes(r => ({ ...r, [action]: out }));
    } catch { setRes(r => ({ ...r, [action]: { tone: 'bad', lines: ['Could not reach the server. Try again.'] } })); }
    setBusy('');
  }
  const box = (k: string) => res[k] && <div className={'mt-3 rounded-xl p-3 text-sm ' + (res[k].tone === 'ok' ? 'bg-emerald-50 text-emerald-800' : res[k].tone === 'bad' ? 'bg-red-50 text-red-800' : 'bg-slate-50 text-slate-600')}>{res[k].lines.map((l, i) => <p key={i} className={i ? 'mt-1' : 'font-semibold'}>{l}</p>)}</div>;
  const btn = 'rounded-xl bg-[#0757d5] px-4 py-2 text-sm font-bold text-white disabled:opacity-60';
  return (
    <div className="mt-5 grid gap-4 lg:grid-cols-3">
      <div className="rounded-2xl border border-slate-200 p-4"><h3 className="font-black">1. Test push to my phone</h3><p className="mt-1 text-xs text-slate-500">Sends straight to the devices on your own account and shows what each push service answered.</p><button className={btn + ' mt-3'} disabled={!!busy} onClick={() => run('push')}>{busy === 'push' ? 'Sending…' : 'Send test push'}</button>{box('push')}</div>
      <div className="rounded-2xl border border-slate-200 p-4"><h3 className="font-black">2. Test the database trigger</h3><p className="mt-1 text-xs text-slate-500">Creates a normal notification and checks the database tells the server to push it. This is the path payment and order alerts use.</p><button className={btn + ' mt-3'} disabled={!!busy} onClick={() => run('trigger')}>{busy === 'trigger' ? 'Waiting…' : 'Test trigger'}</button>{box('trigger')}</div>
      <div className="rounded-2xl border border-slate-200 p-4"><h3 className="font-black">3. Preview a daily email</h3><p className="mt-1 text-xs text-slate-500">Emails you one of the five designs, exactly as customers get it.</p><select value={design} onChange={e => setDesign(e.target.value)} className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">{DESIGNS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><button className={btn + ' mt-2'} disabled={!!busy} onClick={() => run('email')}>{busy === 'email' ? 'Sending…' : 'Email me this design'}</button>{box('email')}</div>
    </div>
  );
}
