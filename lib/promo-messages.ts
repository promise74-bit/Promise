// "Tips & offers" push messages. Rules for anything added here:
//  - only say things that are true today (no invented discounts, prices, countdowns or "limited time")
//  - short, friendly, one clear action; the link goes straight to that action
//  - {hi} becomes "Hi Ada! " (or nothing when we do not know the name)
export type PromoWhen = 'any' | 'morning' | 'evening' | 'weekend' | 'payday' | 'festive' | 'monday' | 'friday';
export type PromoAudience = 'all' | 'inactive';
export type PromoTemplate = { id: string; title: string; body: string; url: string; when?: PromoWhen; audience?: PromoAudience };

export const PROMOS: PromoTemplate[] = [
  { id: 'data', title: 'Need data? 📶', body: '{hi}Pick MTN, Airtel, Glo or 9mobile and top up from your wallet in seconds.', url: '/services/data-subscription/request' },
  { id: 'airtime', title: 'Low on airtime? 📞', body: '{hi}Recharge any network in seconds. Pay straight from your wallet.', url: '/services/airtime-recharge/request' },
  { id: 'wallet', title: 'Pay faster, every time 💳', body: 'Fund your wallet once, then buy data, airtime and bills in a few taps.', url: '/dashboard/wallet' },
  { id: 'electricity', title: 'Light bill? 💡', body: 'Buy electricity tokens from your phone. We verify your meter before you pay.', url: '/services/electricity-bill/request' },
  { id: 'cable', title: 'Renew your TV 📺', body: 'DStv, GOtv or StarTimes: choose your package and pay without leaving the app.', url: '/services/dstv-subscription/request' },
  { id: 'exam', title: 'Exam season 🎓', body: 'Get WAEC, NECO and NABTEB PINs here. Your PIN is emailed to you and saved on your order.', url: '/services/exam-pins/request' },
  { id: 'jamb', title: 'JAMB made simple 📝', body: '{hi}Start your JAMB request from the app and track it step by step.', url: '/services' },
  { id: 'internet', title: 'Smile or Spectranet? 🌐', body: 'Renew your internet plan from the app. We verify Smile accounts before you pay.', url: '/services/internet-subscription/request' },
  { id: 'recharge-pins', title: 'Recharge card PINs 🎟️', body: 'Buy recharge card PINs here and get them by email as soon as they are ready.', url: '/services/data-pins/request' },
  { id: 'receipt', title: 'Need proof of payment? 🧾', body: 'Open Wallet, find the transaction and tap Receipt to print it or save a PDF.', url: '/dashboard/wallet#history' },
  { id: 'pin', title: 'Keep your wallet safe 🔒', body: 'Set a 4-digit payment PIN in Wallet so only you can spend your balance.', url: '/dashboard/wallet' },
  { id: 'transfer', title: 'Fund by bank transfer 🏦', body: 'Get your own account number in Wallet. Send from any bank app and it is credited automatically.', url: '/dashboard/wallet#transfer' },
  { id: 'track', title: 'Track your orders 🔔', body: 'See every order and its status in My Orders. We also notify you when it changes.', url: '/dashboard/orders' },
  { id: 'honest-price', title: 'No surprises 👀', body: 'The price you see is the full amount you pay. Prices are shown before you pay.', url: '/services' },
  { id: 'install', title: 'Add Promise to your Home screen 📲', body: 'Open it like an app, faster every time. Browser menu, then Add to Home screen.', url: '/dashboard' },
  { id: 'help', title: 'Stuck? We are here 💬', body: 'Tap the chat bubble for instant answers, or message our team on WhatsApp.', url: '/dashboard' },

  { id: 'morning-data', title: 'Good morning ☀️', body: '{hi}Start your day connected. Buy data in a few taps.', url: '/services/data-subscription/request', when: 'morning' },
  { id: 'morning-airtime', title: 'Rise and shine ☀️', body: '{hi}Sort your airtime before the day gets busy.', url: '/services/airtime-recharge/request', when: 'morning' },
  { id: 'evening-data', title: 'Good evening 🌙', body: '{hi}Top up before bed so you wake up connected.', url: '/services/data-subscription/request', when: 'evening' },
  { id: 'evening-tv', title: 'Movie night? 🍿', body: 'Renew your DStv, GOtv or StarTimes package in a minute.', url: '/services/dstv-subscription/request', when: 'evening' },
  { id: 'weekend', title: 'Weekend plans? 🎉', body: '{hi}Stay online all weekend with a data top-up from your wallet.', url: '/services/data-subscription/request', when: 'weekend' },
  { id: 'payday', title: 'Payday! 💸', body: '{hi}Sort data, airtime, light and TV in one place.', url: '/dashboard/wallet', when: 'payday' },

  { id: 'safe-pay', title: 'Pay with confidence 🔐', body: 'Your wallet is protected by a payment PIN that only you know.', url: '/dashboard/wallet' },
  { id: 'one-app', title: 'Everything in one place 🧩', body: 'Data, airtime, light, TV, exam PINs and JAMB services. One wallet, one app.', url: '/services' },
  { id: 'notify-me', title: 'Stay in the loop 🔔', body: 'Every payment and order update lands in your Notifications, so nothing slips by.', url: '/dashboard/notifications' },
  { id: 'quick-data', title: 'Data in 3 taps 👆', body: '{hi}Choose network, pick a plan, pay from your wallet. That is it.', url: '/services/data-subscription/request' },
  { id: 'plan-types', title: 'SME, Gifting or Social bundles? 📲', body: 'Browse data plans by type and pick the one that fits how you use data.', url: '/services/data-subscription/request' },
  { id: 'meter', title: 'Never sit in the dark 🔦', body: 'Buy your electricity token in advance. We verify your meter before you pay.', url: '/services/electricity-bill/request' },
  { id: 'student', title: 'Students, we got you 🎒', body: 'WAEC, NECO and NABTEB PINs and JAMB services, all from your phone.', url: '/services' },
  { id: 'refund-promise', title: 'Covered if something fails 🛡️', body: 'If we cannot deliver an order, the money goes back to your wallet automatically.', url: '/dashboard/orders' },
  { id: 'receipts-pdf', title: 'Keep your records tidy 🗂️', body: 'Every successful payment has a receipt you can save as a PDF from Wallet.', url: '/dashboard/wallet#history' },
  { id: 'two-networks', title: 'Two SIMs? 📱', body: '{hi}Top up either line from the same wallet. Just pick the network and number.', url: '/services/airtime-recharge/request' },
  { id: 'gift-data', title: 'Send data to someone you love 💙', body: 'Buy data or airtime for family and friends. Enter their number and pay from your wallet.', url: '/services/data-subscription/request' },
  { id: 'notif-center', title: 'All your updates in one place 📬', body: 'Payments, wallet credits and order updates are saved in Notifications.', url: '/dashboard/notifications' },
  { id: 'exam-prep', title: 'Writing an exam soon? ✏️', body: 'Get your WAEC, NECO or NABTEB PIN early so you are ready on the day.', url: '/services/exam-pins/request' },
  { id: 'jamb-track', title: 'Track your JAMB request 🔎', body: 'Open My Orders to see where your JAMB request stands. We also email you when it is done.', url: '/dashboard/orders' },
  { id: 'verify-meter', title: 'Meter checked before you pay ✅', body: 'Enter your meter number and we verify it first, so your token goes to the right place.', url: '/services/electricity-bill/request' },
  { id: 'smartcard-check', title: 'Smartcard verified first 📺', body: 'We check your DStv, GOtv or StarTimes number before you pay.', url: '/services/gotv-subscription/request' },
  { id: 'monday-start', title: 'Start the week right 🚀', body: '{hi}Sort data, airtime and bills now so the week runs smoothly.', url: '/dashboard', when: 'monday' },
  { id: 'friday-ready', title: 'Friday is here 🙌', body: '{hi}Top up data before the weekend so you are not caught offline.', url: '/services/data-subscription/request', when: 'friday' },
  { id: 'festive-data', title: 'Festive season 🎄', body: '{hi}Stay connected with family this season. Top up data from your wallet in seconds.', url: '/services/data-subscription/request', when: 'festive' },
  { id: 'festive-light', title: 'Keep the lights on 💡', body: 'Buy your electricity token ahead of the holidays. We verify your meter before you pay.', url: '/services/electricity-bill/request', when: 'festive' },
  { id: 'festive-tv', title: 'Holiday viewing 📺', body: 'Renew DStv, GOtv or StarTimes so you do not miss a thing this season.', url: '/services/dstv-subscription/request', when: 'festive' },
  { id: 'festive-gift', title: 'Remember someone today 🎁', body: 'Send airtime or data to a loved one. It takes a minute and you pay from your wallet.', url: '/services/airtime-recharge/request', when: 'festive' },
  { id: 'miss-you', title: 'We miss you 👋', body: '{hi}Your wallet is ready whenever you need data, airtime or bills.', url: '/dashboard', audience: 'inactive' },
  { id: 'all-in-one', title: 'Still need to sort something? 🤔', body: 'Data, airtime, electricity, TV and exam PINs, all in one app.', url: '/services', audience: 'inactive' },
  { id: 'come-back-wallet', title: 'Your wallet is waiting 💙', body: '{hi}Fund it today and your next purchase takes seconds.', url: '/dashboard/wallet', audience: 'inactive' },
];

export type PromoContext = { name?: string | null; now: Date; inactive: boolean; recentIds: string[] };

/** Nigeria is UTC+1 all year (no daylight saving), so "local" time is a fixed offset. */
export const lagos = (d: Date) => new Date(d.getTime() + 3600_000);
export const lagosHour = (d: Date) => lagos(d).getUTCHours();

function activeWhens(now: Date): PromoWhen[] {
  const l = lagos(now), h = l.getUTCHours(), dow = l.getUTCDay(), day = l.getUTCDate();
  const out: PromoWhen[] = ['any'];
  if (h >= 9 && h < 12) out.push('morning');
  if (h >= 17 && h < 20) out.push('evening');
  if (dow === 0 || dow === 6) out.push('weekend');
  if (day >= 25 || day <= 3) out.push('payday');
  if (dow === 1) out.push('monday');
  if (dow === 5) out.push('friday');
  const mo = l.getUTCMonth() + 1;
  if ((mo === 12 && day >= 15) || (mo === 1 && day <= 3)) out.push('festive');
  return out;
}

export function fill(text: string, name?: string | null): string {
  const first = String(name || '').trim().split(/\s+/)[0];
  return text.replace('{hi}', first ? `Hi ${first}! ` : '');
}

/** Picks one message. Never repeats a message the person got in the last 14 days (unless the pool is exhausted). */
export function pickPromo(ctx: PromoContext, rand: () => number = Math.random): (PromoTemplate & { text: string }) | null {
  const whens = activeWhens(ctx.now);
  const fits = PROMOS.filter(p => whens.includes(p.when || 'any') && (p.audience !== 'inactive' || ctx.inactive));
  let pool = fits.filter(p => !ctx.recentIds.includes(p.id));
  if (!pool.length) pool = fits.filter(p => p.id !== ctx.recentIds[0]);
  if (!pool.length) return null;
  // Time-of-day and "we miss you" messages are more relevant right now, so they are drawn more often.
  const weight = (p: PromoTemplate) => (p.audience === 'inactive' ? 3 : p.when && p.when !== 'any' ? 2 : 1);
  let r = rand() * pool.reduce((a, p) => a + weight(p), 0);
  for (const p of pool) { r -= weight(p); if (r < 0) return { ...p, text: fill(p.body, ctx.name) }; }
  const p = pool[pool.length - 1];
  return { ...p, text: fill(p.body, ctx.name) };
}

export const PROMOS_PER_DAY = 3;

// --- Each person's three send times for a given day -------------------------------------------------
// Random but repeatable: the same person and day always give the same three times, so a re-run never double-sends.
// One slot in each part of the day (morning 9:00-11:30, afternoon 13:00-15:30, evening 17:00-19:30, half-hour steps),
// so messages are always at least 90 minutes apart and never at night.
const hash = (str: string) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const seeded = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const PARTS: [number, number][] = [[9 * 60, 11 * 60 + 30], [13 * 60, 15 * 60 + 30], [17 * 60, 19 * 60 + 30]];

/** Lagos calendar date, e.g. "2026-12-22". */
export const lagosDate = (d: Date) => lagos(d).toISOString().slice(0, 10);
/** Minutes after midnight (Lagos) for the person's three sends on that day. */
export function dailySlots(userId: string, dateKey: string): number[] {
  const rand = seeded(hash(userId + '|' + dateKey));
  return PARTS.map(([from, to]) => from + 30 * Math.floor(rand() * ((to - from) / 30 + 1)));
}
/** The instant (UTC) a Lagos-day minute falls on. */
export const slotInstant = (dateKey: string, minute: number) => new Date(Date.parse(dateKey + 'T00:00:00Z') + minute * 60_000 - 3600_000);
