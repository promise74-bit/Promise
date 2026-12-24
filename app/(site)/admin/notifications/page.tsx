import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';
import TestPanel from './TestPanel';

export const metadata = { title: 'Notifications' };
export const dynamic = 'force-dynamic';

const when = (d: string) => new Date(d).toLocaleString('en-NG', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const tone = (s: string) => s === 'sent' ? 'bg-emerald-100 text-emerald-700' : s === 'failed' ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600';

export default async function AdminNotifications({ searchParams }: { searchParams: Promise<{ channel?: string; status?: string }> }) {
  const { channel, status } = await searchParams;
  const admin = createAdminClient();
  const dayStart = new Date(Date.parse(new Date(Date.now() + 3600_000).toISOString().slice(0, 10) + 'T00:00:00Z') - 3600_000).toISOString();
  const count = async (t: string, f?: (q: any) => any) => { let q: any = admin.from(t).select('*', { count: 'exact', head: true }); if (f) q = f(q); const r = await q; return r.error ? null : (r.count ?? 0); };

  let q: any = admin.from('message_log').select('id,channel,kind,user_id,recipient,title,status,detail,created_at').order('created_at', { ascending: false }).limit(150);
  if (channel === 'email' || channel === 'push') q = q.eq('channel', channel);
  if (status === 'failed' || status === 'sent' || status === 'skipped') q = q.eq('status', status);
  const [logRes, devices, promoDevices, optouts, pushToday, pushFailedToday, mailToday, mailFailedToday] = await Promise.all([
    q, count('push_subscriptions'), count('push_subscriptions', x => x.eq('promos', true)), count('email_optouts'),
    count('message_log', x => x.eq('channel', 'push').eq('status', 'sent').gte('created_at', dayStart)), count('message_log', x => x.eq('channel', 'push').eq('status', 'failed').gte('created_at', dayStart)),
    count('message_log', x => x.eq('channel', 'email').eq('status', 'sent').gte('created_at', dayStart)), count('message_log', x => x.eq('channel', 'email').eq('status', 'failed').gte('created_at', dayStart)),
  ]);
  const rows: any[] = logRes.data ?? [];
  const ids = Array.from(new Set(rows.map(r => r.user_id).filter(Boolean)));
  const names = new Map<string, string>();
  if (ids.length) for (const p of (await admin.from('profiles').select('id,full_name').in('id', ids)).data ?? []) names.set(p.id, p.full_name || '');
  const emailReady = !!process.env.BREVO_API_KEY && !!process.env.BREVO_SENDER_EMAIL;
  const card = (label: string, value: string | number | null, hint?: string, bad?: boolean) => <div className={'rounded-2xl p-4 ' + (bad ? 'bg-red-50' : 'bg-slate-50')}><p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p><p className={'mt-1 text-2xl font-black ' + (bad ? 'text-red-700' : '')}>{value ?? '—'}</p>{hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}</div>;
  const pill = (href: string, label: string, on: boolean) => <Link href={href} className={'rounded-full px-3 py-1 text-xs font-bold ' + (on ? 'bg-[#0757d5] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}>{label}</Link>;
  const qs = (c?: string, s?: string) => '/admin/notifications' + (c || s ? '?' + [c && 'channel=' + c, s && 'status=' + s].filter(Boolean).join('&') : '');

  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm sm:p-7">
      <h2 className="text-xl font-black">Notifications &amp; emails</h2>
      <p className="mt-1 text-sm text-slate-500">Every email and push notification the system sends, including failures, plus tests to find out why something is not arriving.</p>
      {logRes.error && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800"><b>The log is not set up yet.</b> Run <code>supabase/migrations/20261223100000_message_log.sql</code> in the Supabase SQL Editor. Until then nothing is recorded and daily emails will not send.</p>}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {card('Phones with alerts on', devices, devices === null ? 'push SQL not run?' : devices === 0 ? 'nobody has subscribed yet' : undefined, devices === 0 || devices === null)}
        {card('Also getting tips', promoDevices, 'opted in to tips & offers')}
        {card('Push today', pushToday, `${pushFailedToday ?? 0} failed`, !!pushFailedToday)}
        {card('Emails today', mailToday, `${mailFailedToday ?? 0} failed`, !!mailFailedToday)}
        {card('Email service', emailReady ? 'Ready' : 'Not set up', emailReady ? 'Brevo key and sender found' : 'BREVO_API_KEY / BREVO_SENDER_EMAIL missing', !emailReady)}
        {card('Unsubscribed', optouts, 'from daily emails')}
      </div>
      <TestPanel />
      <div className="mt-7 flex flex-wrap items-center gap-2"><h3 className="mr-2 font-black">Recent activity</h3>
        {pill(qs(undefined, status), 'All', !channel)}{pill(qs('email', status), 'Emails', channel === 'email')}{pill(qs('push', status), 'Push', channel === 'push')}<span className="mx-1 text-slate-300">|</span>
        {pill(qs(channel), 'Any result', !status)}{pill(qs(channel, 'failed'), 'Failed', status === 'failed')}{pill(qs(channel, 'sent'), 'Sent', status === 'sent')}</div>
      {rows.length === 0 ? <p className="mt-4 rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">Nothing recorded yet.</p> : (
        <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500"><th className="py-2 pr-3">When (Lagos)</th><th className="pr-3">Type</th><th className="pr-3">Customer</th><th className="pr-3">Message</th><th className="pr-3">Result</th><th>Detail</th></tr></thead>
          <tbody>{rows.map(r => <tr key={r.id} className="border-b border-slate-100 align-top"><td className="whitespace-nowrap py-2 pr-3 text-slate-500">{when(r.created_at)}</td><td className="pr-3"><span className="font-bold">{r.channel === 'email' ? '✉️ Email' : '🔔 Push'}</span><br /><span className="text-xs text-slate-500">{r.kind}</span></td><td className="pr-3">{r.user_id && names.get(r.user_id) ? <Link href={`/admin/customers/${r.user_id}`} className="font-semibold text-[#0757d5] hover:underline">{names.get(r.user_id)}</Link> : <span className="text-slate-500">{r.recipient || '—'}</span>}{r.user_id && names.get(r.user_id) && <><br /><span className="text-xs text-slate-500">{r.recipient}</span></>}</td><td className="max-w-[260px] pr-3">{r.title}</td><td className="pr-3"><span className={'rounded-full px-2 py-0.5 text-xs font-bold ' + tone(r.status)}>{r.status}</span></td><td className="max-w-[260px] break-words text-xs text-slate-500">{r.detail}</td></tr>)}</tbody></table></div>)}
    </div>
  );
}
