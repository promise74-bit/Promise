// "Tips & offers" push messages. Rules for anything added here:
//  - only say things that are true today (no invented discounts, prices, countdowns or "limited time")
//  - short, friendly, one clear action; the link goes straight to that action
//  - {hi} becomes "Hi Ada! " (or nothing when we do not know the name)
export type PromoWhen = 'any' | 'morning' | 'evening' | 'weekend' | 'payday';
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

/** Frequency limits: at most 1 a day and 3 a week per person. */
export function withinCaps(sent: Date[], now: Date): boolean {
  const day = sent.filter(d => now.getTime() - d.getTime() < 24 * 3600_000).length;
  const week = sent.filter(d => now.getTime() - d.getTime() < 7 * 24 * 3600_000).length;
  return day < 1 && week < 3;
}
