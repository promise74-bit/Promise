// Automated daily email. Built to land in the inbox rather than Promotions or Spam:
//  - written like a note from a person, one idea per email, one main link, no images, no hype words or emoji in subjects
//  - real plain-text part, reply-to a real mailbox, List-Unsubscribe + one-click unsubscribe, honest footer
//  - five different layouts that rotate per person per day, so the emails never look like a template blast
// Nothing here can force Gmail to pick a tab; see the notes given with the feature.
import { getSiteUrl, sendEmail } from '@/lib/brevo';
import { unsubUrl } from '@/lib/email-unsub';
import { lagosDate } from '@/lib/promo-messages';

export type DailyItem = { id: string; subject: string; heading: string; paras: string[]; cta: string; url: string };
export type DailyStatus = { balance: number; inProgress: number; awaitingPayment: number };
export type DailyDesign = 'note' | 'tip' | 'checklist' | 'spotlight' | 'status';
export const DESIGNS: DailyDesign[] = ['note', 'tip', 'checklist', 'spotlight', 'status'];

// Every line must be true today. No discounts, countdowns or "limited time".
export const DAILY_ITEMS: DailyItem[] = [
  { id: 'data', subject: 'a quick way to buy data', heading: 'Buy data in three taps', paras: ['Open Data, choose your network and plan, then pay from your wallet.', 'Plans are grouped by type (SME, Gifting, Social Bundle) and by Daily, Weekly or Monthly, so the right one is easy to find.', 'The price you see is the full amount you pay.'], cta: 'Buy data', url: '/services/data-subscription/request' },
  { id: 'airtime', subject: 'topping up airtime from your wallet', heading: 'Recharge any network in seconds', paras: ['Choose MTN, Airtel, Glo or 9mobile, enter the number and the amount (minimum ₦50), and pay from your wallet.', 'You can top up for yourself or for someone else.'], cta: 'Buy airtime', url: '/services/airtime-recharge/request' },
  { id: 'wallet', subject: 'two ways to fund your wallet', heading: 'Fund once, pay faster every time', paras: ['Pay by card with Paystack, or get your own account number in Wallet and send money to it from any bank app. Transfers are credited automatically.', 'Once your wallet has money, buying data, airtime and bills takes a few taps.'], cta: 'Open my wallet', url: '/dashboard/wallet' },
  { id: 'receipt', subject: 'where to find your receipts', heading: 'Proof of payment, any time', paras: ['Open Wallet, find the transaction under Transactions and tap Receipt. You can print it or keep a copy as a PDF.', 'You can filter by type, status and date to find an older payment quickly.'], cta: 'Open transactions', url: '/dashboard/wallet#history' },
  { id: 'pin', subject: 'a small step that keeps your wallet safe', heading: 'Set a payment PIN', paras: ['Your payment PIN is a 4-digit code you enter when you pay from your wallet. Only you know it.', 'Set or change it in Wallet. Please never share your PIN or password with anyone, including us.'], cta: 'Set my PIN', url: '/dashboard/wallet' },
  { id: 'electricity', subject: 'buying an electricity token', heading: 'Light bill sorted from your phone', paras: ['Pick your provider, enter your meter number and meter type (prepaid or postpaid) and the amount (minimum ₦1,000).', 'We verify the meter before you pay, and your token appears on the order and in your notifications.'], cta: 'Buy electricity', url: '/services/electricity-bill/request' },
  { id: 'cable', subject: 'renewing DStv, GOtv or StarTimes', heading: 'Renew your TV subscription', paras: ['Choose DStv, GOtv or StarTimes, pick your package and enter your smartcard or IUC number.', 'We check the number before you pay.'], cta: 'Renew my TV', url: '/services/dstv-subscription/request' },
  { id: 'exam', subject: 'getting WAEC, NECO or NABTEB PINs', heading: 'Exam PINs, delivered to your email', paras: ['Buy a WAEC, NECO or NABTEB PIN in the app. When it is ready we email it to you, and it is saved on your order page.', 'Keep the email private, because anyone with the PIN can use it.'], cta: 'Get an exam PIN', url: '/services/exam-pins/request' },
  { id: 'jamb', subject: 'JAMB services in one place', heading: 'Start your JAMB request', paras: ['All JAMB services are in the JAMB Services menu. Open the one you need to see its price, then request it.', 'You can follow the status of your request in My Orders, and we email you when it is done.'], cta: 'See JAMB services', url: '/services' },
  { id: 'orders', subject: 'following your orders', heading: 'Know where every order stands', paras: ['My Orders shows each order and its status: Pending (waiting for payment), Processing, Completed, or Needs information.', 'You also get a notification whenever a status changes.'], cta: 'Open my orders', url: '/dashboard/orders' },
  { id: 'transfer', subject: 'funding by bank transfer', heading: 'Your own account number', paras: ['In Wallet, tap Get my account number. Send any amount to it from your bank app and your wallet is credited automatically, usually within a minute.'], cta: 'Get my account number', url: '/dashboard/wallet#transfer' },
  { id: 'refund', subject: 'what happens if an order fails', heading: 'You are covered if something goes wrong', paras: ['If we cannot deliver an order, your money is refunded to your wallet automatically and you get a notification.', 'If an order says Processing, please wait a few minutes before trying again.'], cta: 'See my orders', url: '/dashboard/orders' },
  { id: 'alerts', subject: 'getting instant alerts on your phone', heading: 'Turn on notifications', paras: ['Get an instant alert for payments, wallet changes and order updates. You can switch it off any time in Notifications.'], cta: 'Open notifications', url: '/dashboard/notifications' },
  { id: 'install', subject: 'opening Promise like an app', heading: 'Add Promise to your Home screen', paras: ['On your phone, open the browser menu and choose Add to Home screen (or Install app).', 'It opens like any other app, and it is quicker every time.'], cta: 'Open Promise', url: '/dashboard' },
  { id: 'help', subject: 'if you ever get stuck', heading: 'Help is one tap away', paras: ['Use the chat bubble in the app for instant answers about your wallet, orders and services.', 'If you need a person, message our team on WhatsApp from the same chat.'], cta: 'Open the app', url: '/dashboard' },
  { id: 'internet', subject: 'renewing Smile or Spectranet', heading: 'Home internet, renewed from the app', paras: ['Choose Smile or Spectranet, pick your plan and enter your account or router ID. We verify Smile accounts before you pay.'], cta: 'Renew internet', url: '/services/internet-subscription/request' },
  { id: 'recharge-pins', subject: 'recharge card PINs by email', heading: 'Recharge card PINs, emailed to you', paras: ['Buy recharge card PINs in the app. When they are ready we email them to you, and they are also saved on your order.'], cta: 'Buy recharge PINs', url: '/services/data-pins/request' },
  { id: 'safety', subject: 'keeping your account safe', heading: 'Three habits that protect your wallet', paras: ['Never share your payment PIN, password or OTP with anyone. We will never ask for them.', 'Check the phone number, network or meter number before you pay.', 'If you think someone knows your PIN, change it in Wallet straight away.'], cta: 'Open my wallet', url: '/dashboard/wallet' },
];

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const naira = (n: number) => '₦' + Math.round(n).toLocaleString('en-NG');
const first = (n?: string | null) => String(n || '').trim().split(/\s+/)[0] || '';
const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`;
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

export const itemFor = (userId: string, dateKey: string, recent: string[] = []) => {
  const pool = DAILY_ITEMS.filter(i => !recent.includes(i.id));
  const list = pool.length ? pool : DAILY_ITEMS;
  return list[hash('item|' + userId + '|' + dateKey) % list.length];
};
export function designFor(userId: string, dateKey: string, hasStatus: boolean): DailyDesign {
  let d = DESIGNS[hash('design|' + userId + '|' + dateKey) % DESIGNS.length];
  if (d === 'status' && !hasStatus) d = DESIGNS[(DESIGNS.indexOf(d) + 1 + (hash(userId) % 4)) % 4]; // skip "status" when there is nothing personal to show
  return d;
}
export const subjectFor = (item: DailyItem, name?: string | null) => { const n = first(name); return n ? `${n}, ${item.subject}` : item.subject.charAt(0).toUpperCase() + item.subject.slice(1); };

type Ctx = { design: DailyDesign; item: DailyItem; name?: string | null; status?: DailyStatus; siteUrl: string; unsub: string; brand: string };

const footer = (c: Ctx, color = '#6b7280') => `<p style="margin:28px 0 0;font:12px/1.6 ${FONT};color:${color}">You are getting this because you have an account with ${esc(c.brand)}. <a href="${c.unsub}" style="color:${color};text-decoration:underline">Unsubscribe from daily emails</a> any time with one tap. You will still receive important emails about your payments and orders.</p>`;
const link = (c: Ctx) => c.siteUrl + c.item.url;
const paras = (c: Ctx, style: string) => c.item.paras.map(p => `<p style="margin:0 0 14px;${style}">${esc(p)}</p>`).join('');
const wrap = (c: Ctx, bg: string, inner: string) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(c.item.heading)}</title></head><body style="margin:0;padding:0;background:${bg}"><div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(c.item.paras[0])}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${bg}"><tr><td align="center" style="padding:24px 12px">${inner}</td></tr></table></body></html>`;

function statusBlock(c: Ctx) {
  const s = c.status; if (!s) return '';
  const row = (k: string, v: string) => `<tr><td style="padding:9px 0;border-bottom:1px solid #e5e7eb;font:14px ${FONT};color:#475569">${k}</td><td align="right" style="padding:9px 0;border-bottom:1px solid #e5e7eb;font:700 15px ${FONT};color:#0f172a">${v}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 22px">${row('Wallet balance', naira(s.balance))}${s.inProgress ? row('Orders being processed', String(s.inProgress)) : ''}${s.awaitingPayment ? row('Orders waiting for payment', String(s.awaitingPayment)) : ''}</table>`;
}

export function renderDaily(c: Ctx): { subject: string; html: string; text: string } {
  const hi = first(c.name) ? `Hi ${esc(first(c.name))},` : 'Hello,';
  const subject = subjectFor(c.item, c.name);
  const url = link(c);
  let html = '';
  if (c.design === 'note') {
    // Looks like a short personal email: no boxes, no buttons, one plain link.
    html = wrap(c, '#ffffff', `<table role="presentation" width="100%" style="max-width:560px"><tr><td style="font:16px/1.65 ${FONT};color:#1f2937"><p style="margin:0 0 16px">${hi}</p><p style="margin:0 0 16px;font-weight:700">${esc(c.item.heading)}</p>${paras(c, '')}<p style="margin:18px 0"><a href="${url}" style="color:#0757d5;text-decoration:underline">${esc(c.item.cta)}</a></p><p style="margin:24px 0 0">Thanks,<br>The ${esc(c.brand)} team</p>${footer(c)}</td></tr></table>`);
  } else if (c.design === 'tip') {
    html = wrap(c, '#f3f4f6', `<table role="presentation" width="100%" style="max-width:560px;background:#fff;border-radius:14px;border-top:5px solid #0757d5"><tr><td style="padding:26px 26px 22px;font:16px/1.6 ${FONT};color:#1f2937"><p style="margin:0 0 6px;font:700 12px ${FONT};letter-spacing:1px;color:#0757d5">TIP OF THE DAY</p><h1 style="margin:0 0 14px;font:800 22px/1.3 ${FONT};color:#0f172a">${esc(c.item.heading)}</h1><p style="margin:0 0 14px">${hi}</p>${paras(c, '')}<p style="margin:20px 0 0"><a href="${url}" style="display:inline-block;background:#0757d5;color:#fff;text-decoration:none;font:700 15px ${FONT};padding:12px 22px;border-radius:10px">${esc(c.item.cta)}</a></p>${footer(c)}</td></tr></table>`);
  } else if (c.design === 'checklist') {
    const items = c.item.paras.map((p, i) => `<tr><td valign="top" style="padding:8px 12px 8px 0"><div style="width:24px;height:24px;border-radius:50%;background:#e8f0ff;color:#0757d5;text-align:center;font:800 13px/24px ${FONT}">${i + 1}</div></td><td style="padding:8px 0;font:15px/1.55 ${FONT};color:#334155">${esc(p)}</td></tr>`).join('');
    html = wrap(c, '#ffffff', `<table role="presentation" width="100%" style="max-width:560px"><tr><td style="font:16px/1.6 ${FONT};color:#1f2937"><p style="margin:0 0 4px">${hi}</p><h1 style="margin:0 0 12px;font:800 21px/1.3 ${FONT};color:#0f172a">${esc(c.item.heading)}</h1><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 10px">${items}</table><p style="margin:16px 0 0"><a href="${url}" style="color:#0757d5;font-weight:700;text-decoration:underline">${esc(c.item.cta)} →</a></p>${footer(c)}</td></tr></table>`);
  } else if (c.design === 'spotlight') {
    html = wrap(c, '#eef2f7', `<table role="presentation" width="100%" style="max-width:560px;border-radius:14px;overflow:hidden"><tr><td style="background:#071a3a;padding:22px 26px;font:800 20px/1.3 ${FONT};color:#ffffff">${esc(c.item.heading)}</td></tr><tr><td style="background:#ffffff;padding:24px 26px;font:16px/1.6 ${FONT};color:#1f2937"><p style="margin:0 0 14px">${hi}</p>${paras(c, '')}<p style="margin:18px 0 0"><a href="${url}" style="display:inline-block;border:2px solid #0757d5;color:#0757d5;text-decoration:none;font:700 15px ${FONT};padding:10px 20px;border-radius:999px">${esc(c.item.cta)}</a></p>${footer(c)}</td></tr></table>`);
  } else {
    html = wrap(c, '#f8fafc', `<table role="presentation" width="100%" style="max-width:560px;background:#fff;border:1px solid #e5e7eb;border-radius:14px"><tr><td style="padding:24px 26px;font:16px/1.6 ${FONT};color:#1f2937"><p style="margin:0 0 4px">${hi}</p><p style="margin:0 0 6px;font:700 13px ${FONT};color:#64748b">YOUR ACCOUNT TODAY</p>${statusBlock(c)}<h2 style="margin:6px 0 10px;font:800 19px/1.3 ${FONT};color:#0f172a">${esc(c.item.heading)}</h2>${paras(c, 'font-size:15px;')}<p style="margin:16px 0 0"><a href="${url}" style="color:#0757d5;font-weight:700;text-decoration:underline">${esc(c.item.cta)} →</a></p>${footer(c)}</td></tr></table>`);
  }
  const s = c.status;
  const text = [first(c.name) ? `Hi ${first(c.name)},` : 'Hello,', '', ...(c.design === 'status' && s ? [`Wallet balance: ${naira(s.balance)}`, ...(s.inProgress ? [`Orders being processed: ${s.inProgress}`] : []), ...(s.awaitingPayment ? [`Orders waiting for payment: ${s.awaitingPayment}`] : []), ''] : []), c.item.heading, '', ...c.item.paras.flatMap(p => [p, '']), `${c.item.cta}: ${url}`, '', `Thanks,`, `The ${c.brand} team`, '', `You are getting this because you have an account with ${c.brand}. Unsubscribe from daily emails: ${c.unsub}`].join('\n');
  return { subject, html, text };
}

/* ------------------------------ the daily run ------------------------------ */

export const DAILY_EMAIL_CAP = 250;      // per day: stays under Brevo's free plan (300/day) and leaves room for order emails
const PER_RUN = 60;                      // per scheduled run, so one run finishes in a few seconds
type Person = { id: string; email: string; name?: string | null };
export type DailyRun = { now?: Date; dry?: boolean; limit?: number; request?: Request; people?: () => Promise<Person[]>; send?: typeof sendEmail };

async function authPeople(admin: any): Promise<Person[]> {
  const out: Person[] = [];
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const u of data.users) if (u.email && u.email_confirmed_at) out.push({ id: u.id, email: u.email });
    if (data.users.length < 1000) break;
  }
  return out;
}

export async function runDailyEmails(admin: any, run: DailyRun = {}) {
  const now = run.now ?? new Date(), send = run.send ?? sendEmail, dateKey = lagosDate(now);
  const out = { people: 0, optedOut: 0, alreadyToday: 0, capReached: false, sent: 0, failed: 0, dry: !!run.dry, preview: [] as { to: string; design: string; subject: string }[] };
  const dayStart = new Date(Date.parse(dateKey + 'T00:00:00Z') - 3600_000);

  const logs = await admin.from('message_log').select('user_id,detail,created_at').eq('kind', 'daily-email').eq('status', 'sent').gte('created_at', new Date(now.getTime() - 20 * 86400_000).toISOString()).limit(50000);
  if (logs.error) throw new Error('Cannot send daily emails until the message_log SQL has been run: ' + logs.error.message); // never send blind: the log is what stops repeats
  const todayCount = (logs.data || []).filter((l: any) => new Date(l.created_at) >= dayStart).length;
  const room = Math.min(run.limit ?? PER_RUN, DAILY_EMAIL_CAP - todayCount);
  if (room <= 0) return { ...out, capReached: true };

  const optouts = new Set<string>(((await admin.from('email_optouts').select('user_id')).data || []).map((r: any) => r.user_id));
  const lastSent = new Map<string, number>(), recent = new Map<string, string[]>(), sentToday = new Set<string>();
  for (const l of (logs.data || []).sort((a: any, b: any) => +new Date(b.created_at) - +new Date(a.created_at))) {
    if (!lastSent.has(l.user_id)) lastSent.set(l.user_id, +new Date(l.created_at));
    if (new Date(l.created_at) >= dayStart) sentToday.add(l.user_id);
    const r = recent.get(l.user_id) || []; if (l.detail && r.length < 12) r.push(String(l.detail).replace(/^item:/, '')); recent.set(l.user_id, r);
  }
  const people = await (run.people ? run.people() : authPeople(admin));
  out.people = people.length;
  const eligible = people.filter(p => { if (optouts.has(p.id)) { out.optedOut++; return false; } if (sentToday.has(p.id)) { out.alreadyToday++; return false; } return true; })
    .sort((a, b) => (lastSent.get(a.id) ?? 0) - (lastSent.get(b.id) ?? 0)).slice(0, room); // people we have not emailed for the longest go first
  if (!eligible.length) return out;

  const ids = eligible.map(p => p.id), names = new Map<string, string>(), bal = new Map<string, number>(), busy = new Map<string, number>(), wait = new Map<string, number>();
  for (let i = 0; i < ids.length; i += 150) {
    const part = ids.slice(i, i + 150);
    const [pr, wa, od] = await Promise.all([
      admin.from('profiles').select('id,full_name').in('id', part), admin.from('wallets').select('user_id,balance').in('user_id', part),
      admin.from('orders').select('customer_id,status').in('customer_id', part).in('status', ['pending', 'processing', 'needs_information']),
    ]);
    for (const p of pr.data || []) if (p.full_name) names.set(p.id, p.full_name);
    for (const w of wa.data || []) bal.set(w.user_id, Number(w.balance || 0));
    for (const o of od.data || []) (o.status === 'pending' ? wait : busy).set(o.customer_id, ((o.status === 'pending' ? wait : busy).get(o.customer_id) || 0) + 1);
  }

  const siteUrl = getSiteUrl(run.request), brand = process.env.BREVO_SENDER_NAME?.trim() || 'Promise Computer Research', replyTo = process.env.BREVO_SENDER_EMAIL?.trim();
  const jobs = eligible.map(p => {
    const status: DailyStatus = { balance: bal.get(p.id) ?? 0, inProgress: busy.get(p.id) ?? 0, awaitingPayment: wait.get(p.id) ?? 0 };
    const hasStatus = status.balance > 0 || status.inProgress > 0 || status.awaitingPayment > 0;
    const design = designFor(p.id, dateKey, hasStatus), item = itemFor(p.id, dateKey, recent.get(p.id));
    const unsub = unsubUrl(p.id, run.request), name = names.get(p.id) ?? p.name;
    return { p, item, design, mail: renderDaily({ design, item, name, status: design === 'status' ? status : undefined, siteUrl, unsub, brand }), unsub, name };
  });
  out.preview = jobs.slice(0, 10).map(j => ({ to: j.p.email.replace(/^(.).*(@.*)$/, '$1***$2'), design: j.design, subject: j.mail.subject }));
  if (run.dry) return out;

  for (let i = 0; i < jobs.length; i += 10) {
    await Promise.all(jobs.slice(i, i + 10).map(async j => {
      try {
        await send({ to: j.p.email, toName: j.name || undefined, subject: j.mail.subject, html: j.mail.html, text: j.mail.text, replyTo, tags: ['daily'], kind: 'daily-email', userId: j.p.id, logDetail: 'item:' + j.item.id,
          headers: { 'List-Unsubscribe': `<${j.unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } });
        out.sent++;
      } catch { out.failed++; }
    }));
  }
  return out;
}
