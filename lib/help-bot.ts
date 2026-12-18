// Free help bot: no AI model, no cost, no data leaves the browser.
// It is "smart" in the practical sense: typo-tolerant matching, weighted intents, Nigerian Pidgin phrases,
// follow-up memory ("how much?", "where?"), detection of networks / amounts / data sizes / phone numbers / order
// references, "did you mean" questions when unsure, and a WhatsApp hand-off that already contains the context.
// Only describe things the site really does. Anything uncertain goes to a human on WhatsApp.
import { FACEBOOK_URL, INSTAGRAM_URL } from '@/lib/social';

export const WHATSAPP = 'https://wa.me/2347058391188';
export type BotLink = { label: string; href: string; external?: boolean };
export type BotReply = { text: string; links?: BotLink[]; chips?: string[]; intent?: string };
export type BotCtx = { last?: string; network?: string; ref?: string; misses: number; turns: number };
export const NEW_CTX: BotCtx = { misses: 0, turns: 0 };

type Ent = { network?: string; amount?: number; size?: string; ref?: string; phone?: string; phoneNetwork?: string };
type Intent = {
  id: string;
  label: string; // shown on "did you mean" chips; must route back to this intent
  strong?: string[]; weak?: string[]; phrases?: RegExp[];
  reply: BotReply | ((e: Ent, c: BotCtx) => BotReply);
};

/** WhatsApp link that already says what the customer needs, so the team does not have to ask again. */
export function humanLink(topic?: string, ref?: string, label = 'Chat with our team on WhatsApp'): BotLink {
  const msg = `Hello Promise Computer Research, I need help${topic ? ' with ' + topic : ''}.${ref ? ' Order reference: ' + ref + '.' : ''}`;
  return { label, href: `${WHATSAPP}?text=${encodeURIComponent(msg.slice(0, 400))}`, external: true };
}
const human = humanLink();

/* ---------- reading the message ---------- */

const NETWORKS: [string, RegExp][] = [['MTN', /\bmtn\b/], ['Airtel', /\bairtel\b/], ['Glo', /\bglo\b/], ['9mobile', /\b(9 ?mobile|etisalat)\b/]];
const PREFIX: Record<string, string[]> = {
  MTN: ['0803', '0806', '0703', '0706', '0813', '0816', '0810', '0814', '0903', '0906', '0913', '0916', '0704'],
  Airtel: ['0802', '0808', '0708', '0812', '0701', '0902', '0901', '0907', '0912'],
  Glo: ['0805', '0807', '0705', '0815', '0811', '0905', '0915'],
  '9mobile': ['0809', '0818', '0817', '0909', '0908'],
};

function entities(raw: string): Ent {
  const t = raw.toLowerCase();
  const e: Ent = {};
  for (const [n, re] of NETWORKS) if (re.test(t)) { e.network = n; break; }
  const ref = raw.match(/\bpcr[-\s]?(\d{6,12})\b/i);
  if (ref) e.ref = 'PCR-' + ref[1];
  const ph = t.replace(/[\s-]/g, '').match(/(?:\+?234|0)([789][01]\d{8})(?!\d)/);
  if (ph) {
    e.phone = '0' + ph[1];
    const p4 = e.phone.slice(0, 4);
    e.phoneNetwork = Object.keys(PREFIX).find(n => PREFIX[n].includes(p4));
  }
  const sz = t.match(/(\d+(?:\.\d+)?)\s?(gb|gig|gigs|giga|gigabytes?|mb|meg|megs|megabytes?|tb)\b/);
  if (sz) e.size = sz[1] + (/^g/.test(sz[2]) ? 'GB' : /^m/.test(sz[2]) ? 'MB' : 'TB');
  const am = t.match(/(?:₦|\bngn\s?|\bn(?=\d))\s?(\d[\d,]*(?:\.\d+)?)\s?(k)?(?!\s?(?:gb|mb))/) ||
    t.match(/\b(\d[\d,]*(?:\.\d+)?)\s?(k)?\s?(?:naira|ngn)\b/) ||
    t.match(/\b(?:for|of|worth|amount)\s+(\d[\d,]*)\s?(k)?\b(?!\s?(?:gb|mb|tb|gig|giga|meg))/) ||
    t.match(/\b(\d+(?:\.\d+)?)(k)\b/);
  if (am && !ph) {
    const n = parseFloat(am[1].replace(/,/g, '')) * (am[2] ? 1000 : 1);
    if (n > 0 && n < 10_000_000) e.amount = n;
  }
  return e;
}

// Words that show someone is writing Nigerian Pidgin (used only to answer in a friendlier tone).
const PIDGIN_MARK = /\b(dey|wetin|abeg|wahala|oga|comot|commot|una|wey|sef|biko|jare|chop|chopped|tey|sabi|wan|e no|i no|no fit|make i|how far|how you dey|dem don|e don|i don|no get|no go|sharp sharp|how (i|we|person|someone|one) (go|fit))\b/;
export const isPidgin = (raw: string) => PIDGIN_MARK.test(raw.toLowerCase().replace(/['’`]/g, ''));

// Pidgin / slang phrases rewritten to plain words, most specific first.
const SLANG: [RegExp, string][] = [
  [/(\d)\s?(gig|gigs|giga|gigabytes?)\b/g, '$1 gb'],
  [/(\d)\s?(meg|megs|megabytes?)\b/g, '$1 mb'],
  [/\be ?(kaaro|kaasan|kaale|kaabo|kasan)\b/g, ' hello '],
  [/\be ?(se|seun)\b/g, ' thanks '],
  [/\bhow (e|it) (go|will|dey) (take )?(reach|land|enter|arrive|come|take)\b/g, ' how long '],
  [/\bhow (far|you dey|una dey|body|bodi|e dey go)\b/g, ' hello '],
  [/\bwh?ats\b/g, ' what is '],
  [/\b(wetin|wat|wot)( be| dey| na| is)?\b/g, ' what is '],
  [/\bhow (i|we|person|someone|one) (go|fit|suppose)( take)?\b/g, ' how do i '],
  [/\bi (dey|am|m) (find|looking for|look for|searching for|search for)\b/g, ' i want to '],
  [/\b(wan|wann) make i\b/g, ' want to '],
  [/\b(wan|wann)\b/g, ' want to '],
  [/\bmake i\b/g, ' let me '],
  [/\bi no (fit|dey able)\b/g, ' i cannot '],
  [/\b(no|never|nt) (dey |don |yet )?(enter|land|reach|show|come|arrive|drop|reflect|credit|deliver(ed)?|receive(d)?)\b/g, ' not received '],
  [/\b(don|already) (enter|land|reach|show|arrive|drop|reflect|credit(ed)?)\b/g, ' received '],
  [/\b(no|never) (dey )?(work|function|gree|go through|go)\b/g, ' not working '],
  [/\b(hang(ing)?|jam(ming)?|freeze|frozen)\b/g, ' stuck '],
  [/\b(tey|tay)( tey)?\b/g, ' long time '],
  [/\b(wahala|wahalla|palava|gbege|issue|issues|trouble)\b/g, ' problem '],
  [/\b(comot|commot|vanish(ed)?)\b/g, ' gone '],
  [/\b(chop|chopped|swallow(ed)?)\b/g, ' took '],
  [/\bno get\b/g, ' have no '],
  [/\bi dey\b/g, ' i am '],
  [/\b(abeg|biko|jowo|oga|madam|boss|bros|sef|jare|please|pls|plz|kindly|sharp sharp)\b/g, ' '],
  [/\b(dey|dy|na)\b/g, ' is '],
  [/\bdem\b/g, ' they '], [/\buna\b/g, ' you '], [/\bwey\b/g, ' that '], [/\bsabi\b/g, ' know '],
  [/\bo\s*$/g, ''],
];
// Single-word fixes: SMS spelling, units, and greetings / thanks in Yoruba, Igbo and Hausa.
const WORDS: Record<string, string> = {
  u: 'you', ur: 'your', r: 'are', hw: 'how', wen: 'when', whn: 'when', wer: 'where', wher: 'where', hv: 'have', dnt: 'dont', dis: 'this', dat: 'that', wit: 'with', d: 'the', nw: 'now',
  thnx: 'thanks', thx: 'thanks', tnx: 'thanks', tanx: 'thanks', tanks: 'thanks', msg: 'message', acct: 'account', acc: 'account', bal: 'balance', trx: 'transaction', txn: 'transaction', trans: 'transaction',
  recpt: 'receipt', rcpt: 'receipt', pwd: 'password', pw: 'password', pword: 'password', reload: 'recharge', topup: 'topup',
  giga: 'gb', gigs: 'gb', gig: 'gb', gigabyte: 'gb', gigabytes: 'gb', megabyte: 'mb', megabytes: 'mb', meg: 'mb', megs: 'mb', net: 'internet',
  sannu: 'hello', kedu: 'hello', ndewo: 'hello', bawo: 'hello', ekaaro: 'hello', ekaasan: 'hello', ekaale: 'hello', ekaabo: 'hello',
  nagode: 'thanks', daalu: 'thanks', dalu: 'thanks', eseun: 'thanks', ese: 'thanks',
};

function norm(raw: string): string {
  let t = raw.toLowerCase().replace(/₦/g, ' naira ').replace(/['’`]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  for (const [re, to] of SLANG) t = t.replace(re, to);
  return t.split(/\s+/).map(w => (w in WORDS ? WORDS[w] : w)).filter(Boolean).join(' ');
}

function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1); // swapped neighbours
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev2 = prev; prev = cur;
  }
  return prev[b.length];
}

/** How well does one keyword match the message? 1 = exact/stem, 0.7 = typo, 0 = no. A leading "=" means exact only. */
function hit(tokens: string[], kw: string): number {
  const exactOnly = kw.startsWith('=');
  const k = exactOnly ? kw.slice(1) : kw;
  let best = 0;
  for (const tk of tokens) {
    if (tk === k) return 1;
    if (exactOnly) continue;
    if (k.length >= 4 && tk.startsWith(k) && tk.length - k.length <= 3) best = Math.max(best, 1);
    else if (k.length >= 5 && tk[0] === k[0]) {
      const max = k.length >= 8 ? 2 : 1;
      if (distance(tk, k, max) <= max) best = Math.max(best, 0.7);
    }
  }
  return best;
}

function score(it: Intent, tokens: string[], text: string): number {
  let s = 0;
  for (const k of it.strong ?? []) s += 2 * hit(tokens, k);
  for (const k of it.weak ?? []) s += 1 * hit(tokens, k);
  for (const re of it.phrases ?? []) if (re.test(text)) s += 3;
  return s;
}

/* ---------- what the bot knows ---------- */

const money = (n: number) => '₦' + n.toLocaleString('en-NG');

const INTENTS: Intent[] = [
  { id: 'frustrated', label: 'I need urgent help',
    strong: ['scam', 'scammer', 'fraud', 'thief', 'stole', 'stolen', 'useless', 'rubbish', 'nonsense', 'angry', 'furious', 'cheat', 'cheated', '419', 'urgent', 'emergency'],
    phrases: [/\b(very|so) (bad|slow)\b/, /\bi (am|m) (tired|fed up|angry)\b/, /\bwhat (kind|sort) of\b/],
    reply: { text: 'I am sorry about this. I know how stressful it is when money or an order is involved.\n\nThe quickest fix is a person looking at your order. Message our team on WhatsApp and include your order reference (from My Orders). Meanwhile please do not pay again for the same thing.', links: [{ label: 'My Orders', href: '/dashboard/orders' }, humanLink('an urgent problem')], chips: ['I was charged but not delivered'] } },

  { id: 'refund', label: 'Refund / not delivered',
    strong: ['refund', 'refunded', 'undelivered', 'deduct', 'debit', 'reverse', 'reversal'],
    phrases: [/money (was |has |got )?(deducted|taken|gone|removed)/, /(debited|charged|deducted) but/, /failed (order|transaction|payment|purchase)/, /(transaction|payment|order|purchase|recharge) (is )?(not working|failed|fail|unsuccessful|declined)/, /not (delivered|received|credited|showing|reflect)/, /didn?t (get|receive|show|reflect|arrive|enter)/, /never (got|received|arrived)/, /(money|cash|credit) (don )?(go|comot|commot|gone)/, /e no (enter|come|show|land|reach)/, /nothing (come|enter|show)/, /dem don (collect|take|deduct)/, /i (was|got) charged/, /(took|taken|take|carried|carry|collected|collect|removed) (my )?(money|cash|credit|balance|airtime)/, /(give|return|bring|send) (me )?(back )?(my )?money( back)?/, /money back/, /(money|cash|credit|balance) (is )?(gone|missing|finished)/],
    reply: (_e, c) => ({ text: 'If we could not deliver an order, your money is refunded to your wallet automatically and you get a notification.\n\nIf an order says "processing", please do not buy again. Some orders take a few minutes. If it is still not done after about 10 minutes, message us with the order reference from My Orders.', links: [{ label: 'My Orders', href: '/dashboard/orders' }, { label: 'Wallet history', href: '/dashboard/wallet#history' }, humanLink('an order that was charged but not delivered', c.ref)], chips: ['Track my order', 'Talk to a human'] }) },

  { id: 'wrongnumber', label: 'Sent to the wrong number',
    phrases: [/wrong (number|meter|smartcard|decoder|account|network|person|line|phone)/, /(sent|send|bought|buy|recharged|recharge|credited|paid|pay) (it |am |him |her )?(to |for |on )?(the )?wrong/, /(sent|bought|recharged|paid|credited) (it )?(to|for) (the )?wrong/, /mistake(n|nly)? (number|meter|network)/],
    reply: (_e, c) => ({ text: 'Once an order is delivered to a number or meter, it usually cannot be taken back, so tell us immediately and we will check what can be done.\n\nPlease have the order reference ready from My Orders. Next time, double-check the number, network and meter type before you pay.', links: [{ label: 'My Orders', href: '/dashboard/orders' }, humanLink('an order sent to the wrong number', c.ref)] }) },

  { id: 'pin', label: 'Payment PIN',
    strong: ['=pin', 'passcode'], weak: ['forgot', 'reset', 'change'],
    phrases: [/(payment|wallet|transaction|my|4 digit|four digit|forgot|forgotten|reset|change|set|create|new|wrong|lock(ed)?) pin\b/, /pin (is )?(lock|wrong|not working|reset|change)/],
    reply: { text: 'Your payment PIN is a 4-digit code you enter when paying from your wallet.\n\nTo create or change it, open Wallet and tap "Set PIN" or "Change PIN". You will confirm with your account password, so it also works if you forgot the old PIN. Five wrong tries lock it for 15 minutes.', links: [{ label: 'Open Wallet', href: '/dashboard/wallet' }, { label: 'Forgot account password', href: '/forgot-password' }], chips: ['Fund my wallet'] } },

  { id: 'transfer', label: 'Fund by bank transfer',
    strong: ['transfer', 'transfers'], weak: ['bank', 'account', 'fund'],
    phrases: [/bank transfer/, /account number/, /transfer (money|to|funds)/, /fund.*(transfer|bank)/, /virtual account/, /\bmy own account\b/],
    reply: { text: 'You can fund by bank transfer: open Wallet and tap "Get my account number". Send any amount to it from any bank app and your wallet is credited automatically, usually within a minute.\n\nIf the account number is not available yet, fund with your card for now.', links: [{ label: 'Wallet: bank transfer', href: '/dashboard/wallet#transfer' }], chips: ['Fund with card', 'Talk to a human'] } },

  { id: 'fund', label: 'Fund my wallet',
    strong: ['fund', 'funding', 'topup', 'deposit', 'wallet', 'balance', 'paystack'], weak: ['card', 'money', 'credit'],
    phrases: [/top ?up/, /add (money|funds|cash)/, /load (my )?wallet/, /put money/, /(drop|keep|pay|deposit) (some )?(money|cash) (in|into|for|to|on) (my )?(wallet|account)/, /(wallet|account|balance) (is )?(empty|low|zero|finished|have no money)/, /have no (money|balance)/, /how (do i|to) (pay|fund)/],
    reply: { text: 'To fund your wallet, open Wallet and choose:\n• Card: enter an amount and pay with Paystack.\n• Bank transfer: get your own account number and send money to it.\n\nYour balance shows at the top of every page.', links: [{ label: 'Fund with card', href: '/dashboard/wallet#fund' }, { label: 'Fund by bank transfer', href: '/dashboard/wallet#transfer' }], chips: ['What is my payment PIN?', 'Get a receipt'] } },

  { id: 'receipt', label: 'Get a receipt',
    strong: ['receipt', 'receipts', 'statement', 'invoice'], weak: ['history', 'transaction', 'transactions'],
    phrases: [/proof of payment/, /payment proof/, /print (my )?(receipt|transaction)/],
    reply: { text: 'Open Wallet and scroll to Transactions. You can filter by type, status and date. Tap "Receipt" beside any successful transaction, then "Print / Save as PDF".', links: [{ label: 'Wallet transactions', href: '/dashboard/wallet#history' }] } },

  { id: 'data', label: 'Buy data',
    strong: ['data', 'gb', 'mb', 'bundle', 'bundles', 'subscribe'], weak: ['internet', 'browsing', 'mtn', 'airtel', 'glo', '9mobile', 'sme', 'gifting'],
    phrases: [/\d\s?(gb|mb)\b/, /buy data/, /data (plan|bundle|sub)/, /(buy|get|need|want|subscribe|load|do) (to |some )?(internet|net|data)\b(?! (plan|subscription))/, /(internet|data) (is )?(finished|over|exhausted|expired|done)/],
    reply: (e) => {
      const bits = ['To buy data: open Data, choose the network and plan, enter the phone number and pay. Prices shown are the final prices.'];
      if (e.network) bits.push(`Pick ${e.network} first on the next page.`);
      if (e.size) bits.push(`Look for a ${e.size} plan in the list; the plans offered depend on the network.`);
      if (e.phoneNetwork && !e.network) bits.push(`That number looks like ${/^(MTN|9)/.test(e.phoneNetwork) ? 'an' : 'a'} ${e.phoneNetwork} line. Numbers can be ported, so choose the network it is really on.`);
      return { text: bits.join('\n\n'), links: [{ label: 'Buy data', href: '/services/data-subscription/request' }], chips: ['Buy airtime', 'My data was not delivered'] };
    } },

  { id: 'airtime', label: 'Buy airtime',
    strong: ['airtime', 'recharge', 'vtu'], weak: ['credit', 'mtn', 'airtel', 'glo', '9mobile', 'call'],
    phrases: [/top ?up (my )?(phone|line|sim)/, /buy (some )?airtime/, /load (my )?(phone|line)/],
    reply: (e) => {
      const bits = ['To buy airtime: open Airtime, choose the network, enter the number and amount (minimum ₦50) and pay.'];
      if (e.amount !== undefined && e.amount < 50) bits.push(`${money(e.amount)} is below the ₦50 minimum, so please enter ₦50 or more.`);
      else if (e.amount !== undefined) bits.push(`For ${money(e.amount)}${e.network ? ' on ' + e.network : ''}, just enter that amount on the next page.`);
      if (e.phoneNetwork && !e.network) bits.push(`That number looks like ${/^(MTN|9)/.test(e.phoneNetwork) ? 'an' : 'a'} ${e.phoneNetwork} line. Numbers can be ported, so choose the network it is really on.`);
      return { text: bits.join('\n\n'), links: [{ label: 'Buy airtime', href: '/services/airtime-recharge/request' }], chips: ['Buy data'] };
    } },

  { id: 'cable', label: 'Cable TV (DStv / GOtv / StarTimes)',
    strong: ['dstv', 'gotv', 'startimes', 'startime', 'cable', 'decoder', 'smartcard', 'iuc', 'multichoice', 'showmax'], weak: ['tv', 'television', 'subscription', 'package', 'bouquet', 'renew', 'expire', 'expired', 'expiring'],
    phrases: [/smart ?card/, /\bi\.?u\.?c\b/, /cable ?tv/],
    reply: { text: 'For cable TV, choose DStv, GOtv or StarTimes, pick your package and enter your smartcard / IUC number. We check the number before you pay.', links: [{ label: 'DStv', href: '/services/dstv-subscription/request' }, { label: 'GOtv', href: '/services/gotv-subscription/request' }, { label: 'StarTimes', href: '/services/startimes-subscription/request' }] } },

  { id: 'electricity', label: 'Buy electricity',
    strong: ['electricity', 'nepa', 'disco', 'prepaid', 'postpaid', 'meter', 'phcn', 'ikedc', 'ekedc', 'aedc', 'ibedc', 'eedc', 'bedc'], weak: ['=light', '=token', 'unit', 'units', 'bill'],
    phrases: [/(buy|load|recharge|get|pay|need|want) (to )?(a |the |my |some )?(token|meter|current|light|nepa|electricity|unit)/, /buy (nepa|light|electricity|unit)/, /pay (nepa|light|electric)/, /electric(ity)? (bill|token)/, /meter (number|type)/],
    reply: (e) => {
      const bits = ['To buy electricity: choose your provider, enter your meter number and meter type (prepaid or postpaid) and the amount (minimum ₦1,000). We verify the meter before you pay. Your token appears on the order and in your notifications.'];
      if (e.amount !== undefined && e.amount < 1000) bits.push(`${money(e.amount)} is below the ₦1,000 minimum, so please enter ₦1,000 or more.`);
      return { text: bits.join('\n\n'), links: [{ label: 'Buy electricity', href: '/services/electricity-bill/request' }, { label: 'My Orders', href: '/dashboard/orders' }] };
    } },

  { id: 'isp', label: 'Internet (Smile / Spectranet)',
    strong: ['smile', 'spectranet', 'wifi', 'router', 'broadband', 'isp'], weak: ['internet'],
    phrases: [/smile (network|data|internet|account)/, /home internet/],
    reply: { text: 'For Smile or Spectranet internet: choose the provider and plan, then enter your Smile account / phone number or Spectranet router ID. We verify Smile accounts before you pay.', links: [{ label: 'Buy internet', href: '/services/internet-subscription/request' }] } },

  { id: 'exam', label: 'WAEC / NECO / NABTEB PIN',
    strong: ['waec', 'neco', 'nabteb', 'nbais'], weak: ['result', 'checker', 'scratch', 'pin', 'pins'],
    phrases: [/exam pins?/, /result checker/, /scratch card/, /check (my )?(waec|neco|nabteb) result/],
    reply: { text: 'WAEC, NECO and NABTEB PINs are normally delivered automatically within minutes of payment. When your PIN is ready it is emailed to you, shown on the order and sent to your notifications. If it is delayed, our team delivers it by hand. If it is taking too long, message us with your order reference.', links: [{ label: 'Buy exam PIN', href: '/services/exam-pins/request' }, { label: 'My Orders', href: '/dashboard/orders' }, human] } },

  { id: 'jamb', label: 'JAMB services',
    strong: ['jamb', 'utme', 'indemnity', 'caps', 'admission'], weak: ['olevel', 'result', 'profile', 'registration', 'letter', 'slip'],
    phrases: [/admission letter/, /original result/, /o ?level/, /profile code/, /registration number/, /change of (course|institution)/, /jamb (result|slip|reprint|printing)/],
    reply: { text: 'All JAMB services are in the JAMB Services dropdown in the menu. Open the one you need to see its price and request it. The price shown is the full amount you pay.', links: [{ label: 'All services', href: '/services' }], chips: ['Talk to a human'] } },

  { id: 'services', label: 'See all services',
    strong: ['service', 'services', 'offer', 'offers'], weak: ['school', 'assignment', 'project', 'property', 'document', 'documents', 'posttutme', 'fees'],
    phrases: [/what do you (offer|do|sell|have)/, /post ?utme/, /school fees/, /what can i (buy|do|get)/],
    reply: { text: 'We offer airtime, data, cable TV, electricity, exam PINs, JAMB services, school and admission help, documents, academic support and property services. Use the menu or the search on the Services page.', links: [{ label: 'Browse services', href: '/services' }] } },

  { id: 'orders', label: 'Track my order',
    strong: ['track', 'tracking', 'status', 'orders'], weak: ['processing', 'pending', 'order', 'waiting', 'still', 'stuck'],
    phrases: [/(order|transaction|payment) (is )?(stuck|pending|processing)/, /order status/, /my orders?/, /where is my/, /still (processing|pending|waiting)/, /not (yet )?(done|ready|complete)/],
    reply: (e, c) => {
      const ref = e.ref || c.ref;
      const head = ref ? `I cannot look up orders from this chat, but ${ref} is easy to find: open My Orders and tap it to see its status.\n\n` : '';
      return { text: head + 'Open My Orders to see every order and its status:\n• Pending: waiting for payment\n• Processing: being delivered, please wait\n• Completed: done\n• Needs information: we may need something from you\n\nYou also get a notification when it changes.', links: [{ label: 'My Orders', href: '/dashboard/orders' }, { label: 'Notifications', href: '/dashboard/notifications' }, ...(ref ? [humanLink('my order', ref)] : [])], chips: ['I was charged but not delivered'] };
    } },

  { id: 'speed', label: 'How long does delivery take?',
    strong: ['minutes', 'instant', 'instantly', 'delay', 'delayed', 'late', 'slow', 'quickly', 'stuck'],
    phrases: [/how (long|fast|soon)/, /when will (it|i|my)/, /delivery (time|speed)/, /long time|taking (too )?long|too long|for (hours|days)|since (morning|yesterday|last night|today)|wait(ing)? (for )?(hours|days)/],
    reply: { text: 'Most orders finish within a few minutes. If an order says "processing", please wait and do not buy again. If it is still not done after about 10 minutes, message us with the order reference from My Orders.', links: [{ label: 'My Orders', href: '/dashboard/orders' }, human] } },

  { id: 'price', label: 'Prices and charges',
    strong: ['price', 'prices', 'cost', 'charge', 'charges', 'rate', 'rates', 'cheap', 'cheaper', 'discount', 'fee', 'fees'],
    phrases: [/how much/, /what is the (price|cost)/, /any (extra|hidden)/],
    reply: { text: 'Prices are shown on each service before you pay, and the price shown is the full amount you pay. Open the service you are interested in to see its current price.', links: [{ label: 'Browse services', href: '/services' }] } },

  { id: 'notifications', label: 'Notifications',
    strong: ['notification', 'notifications', 'bell', 'alert', 'alerts'], phrases: [/push notification/],
    reply: { text: 'The bell at the top shows new updates. Open the Notifications page to filter, read everything and mark all as read.', links: [{ label: 'Notifications', href: '/dashboard/notifications' }] } },

  { id: 'password', label: 'Forgot my password',
    strong: ['password', 'login', 'signin', 'locked'], weak: ['forgot', 'forgotten', 'reset', 'access'],
    phrases: [/log ?in/, /sign ?in/, /cant (log|sign|get in|access)/, /forgot (my )?(password|account)/, /reset (my )?password/],
    reply: { text: 'To reset your password, use the "Forgot password" page. We will email you a reset link.', links: [{ label: 'Reset password', href: '/forgot-password' }] } },

  { id: 'profile', label: 'Update my profile',
    strong: ['profile'], weak: ['name', 'email', 'phone'],
    phrases: [/phone number/, /change (my )?(name|number|email)/, /update (my )?(name|number|details|info|profile)/],
    reply: { text: 'You can update your name and phone number on your Profile page.', links: [{ label: 'Open Profile', href: '/dashboard/profile' }] } },

  { id: 'social', label: 'Facebook / Instagram',
    strong: ['facebook', 'instagram', 'social', 'follow', 'fb', 'ig'], phrases: [/our page/],
    reply: { text: 'Follow us for updates, offers and new services.', links: [{ label: 'Our Facebook page', href: FACEBOOK_URL, external: true }, { label: 'Our Instagram', href: INSTAGRAM_URL, external: true }] } },

  { id: 'pins', label: 'Recharge card PINs',
    strong: ['epin', 'epins'], phrases: [/recharge (card|pin)s?/, /(airtime|data) (card|pin)s?/, /e ?pins?/, /print (recharge|airtime)/],
    reply: { text: 'Recharge card PINs are normally delivered automatically within minutes of payment. When yours is ready it is emailed to you, shown on your order and sent to your notifications. If it is delayed, our team delivers it by hand.', links: [{ label: 'Buy recharge PINs', href: '/services/data-pins/request' }, { label: 'My Orders', href: '/dashboard/orders' }] } },

  { id: 'install', label: 'Install the app',
    strong: ['install', 'homescreen', 'pwa'], phrases: [/home screen/, /(download|get) (the )?app/, /\bapp\b/],
    reply: { text: 'You can install this site like an app. On your phone, open the browser menu and choose "Add to Home screen" (or "Install app").' } },

  { id: 'trust', label: 'Is it safe?',
    strong: ['safe', 'secure', 'legit', 'legitimate', 'trust', 'trusted', 'genuine'], phrases: [/is (this|it|promise) (safe|real|legit|genuine)/, /can i trust/],
    reply: { text: 'Your wallet is protected by a payment PIN that only you know, and card payments go through Paystack. We will never ask for your password, PIN or card details in chat, so never share them with anyone.', links: [{ label: 'About us', href: '/about' }, humanLink('a safety question')] } },

  { id: 'about', label: 'Who are you?',
    phrases: [/who (are|r) (you|u)/, /what (are|r) (you|u)/, /your name/, /are you (a )?(bot|robot|human|real|ai|person)/, /is this (a )?(bot|robot|human)/, /am i (talking|chatting) to/],
    reply: { text: 'I am the Promise helper, an automated assistant that answers common questions about your wallet, orders and services instantly. I am not a person, so for anything I cannot answer our team is on WhatsApp.', links: [human], chips: ['Fund my wallet', 'Buy data', 'Track my order'] } },

  { id: 'problem', label: 'I have a problem',
    weak: ['problem', 'problems', 'help'],
    phrases: [/(i have|i got|i am having|have|got) (a |some )?(problem|problems)/, /something (is )?(wrong|happen)/, /not (okay|fine)/],
    reply: { text: 'Sorry about that. Tell me what it is about, or tap the closest one:', chips: ['I was charged but not delivered', 'Track my order', 'Fund my wallet', 'Talk to a human'] } },

  { id: 'human', label: 'Talk to a human',
    strong: ['human', 'agent', 'person', 'support', 'contact', 'whatsapp', 'complain', 'complaint', 'staff', 'admin', 'manager'],
    phrases: [/talk to/, /speak (to|with)/, /(connect|link) me/, /help me/, /real person/, /customer (care|service)/, /call (me|you|us)/],
    reply: (_e, c) => ({ text: 'Our team is happy to help. Tap below to message us on WhatsApp. Please include your order reference if it is about an order.', links: [humanLink(undefined, c.ref)] }) },

  { id: 'hello', label: 'Say hello',
    phrases: [/^(hi|hello|hey|hiya|howdy|yo|sup|hallo|helo|good (morning|afternoon|evening|day)|help|menu|start)( there)?$/, /^(hi|hello|hey) /, /how (are|r) (you|u)/, /^(wetin dey|how far|how body|how you dey)/],
    reply: () => {
      const h = new Date().getHours();
      const g = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
      return { text: `${g}! What can I help you with?`, chips: ['Fund my wallet', 'Buy data', 'Track my order', 'Talk to a human'] };
    } },

  { id: 'thanks', label: 'Thank you',
    strong: ['thanks', 'thank', 'thankyou', 'thx', 'tnx', 'appreciate', 'awesome', 'perfect', 'noted'], phrases: [/^(ok|okay|alright|fine|sure)( thanks| thank you)?$/, /god bless/, /thank you/],
    reply: { text: 'You are welcome! Anything else?', chips: ['Fund my wallet', 'Talk to a human'] } },

  { id: 'bye', label: 'Goodbye',
    strong: ['bye', 'goodbye'], phrases: [/see you/, /that is all/, /nothing else/, /^(no|nope)( thanks| thank you)?$/],
    reply: { text: 'Bye for now! I am here whenever you need me.' } },
];

const PIDGIN_TEXT: Record<string, string> = { hello: 'How far! Wetin I fit help you with?', thanks: 'You are welcome, no wahala! Anything else?', bye: 'Alright, see you later! I dey here anytime.' };
const SORRY = ['refund', 'frustrated', 'wrongnumber', 'orders', 'speed', 'problem'];
const QUIET = ['hello', 'thanks', 'bye', 'security', 'about', 'human', 'social'];
/** Pidgin writers get a short Pidgin lead-in. The instructions stay in plain English so everyone can follow them. */
function flavour(reply: BotReply, id: string): BotReply {
  if (PIDGIN_TEXT[id]) return { ...reply, text: PIDGIN_TEXT[id] };
  if (QUIET.includes(id)) return reply;
  return { ...reply, text: (SORRY.includes(id) ? 'Sorry o, I hear you. ' : 'No wahala! ') + reply.text };
}

const BY_ID = new Map(INTENTS.map(i => [i.id, i]));
export const START_CHIPS = ['Fund my wallet', 'Buy data', 'Track my order', 'I was charged but not delivered', 'Payment PIN', 'Talk to a human'];
const TOPIC: Record<string, string> = { refund: 'an order that was charged but not delivered', data: 'a data purchase', airtime: 'an airtime purchase', electricity: 'an electricity purchase', cable: 'a cable TV subscription', exam: 'an exam PIN', jamb: 'a JAMB service', orders: 'my order', fund: 'funding my wallet', transfer: 'a bank transfer to my wallet', pin: 'my payment PIN', password: 'logging in', isp: 'an internet subscription' };

/* ---------- safety: never take sensitive details in chat ---------- */

function sensitive(raw: string, text: string): BotReply | null {
  const hasCard = /\b(?:\d[ -]?){15,18}\d\b/.test(raw);
  const sharesSecret = /\b(my )?(pin|password|passcode|otp|cvv|token)( code)?( is| was|:)\s*\S{3,}/i.test(raw) || /\bcvv\b.*\d{3}/.test(text);
  if (!hasCard && !sharesSecret) return null;
  return { text: 'Please do not share your PIN, password, OTP or card details here or with anyone, including us. Our team will never ask for them.\n\nIf you think someone else knows your PIN, change it right away from Wallet. If you shared your password, reset it now.', links: [{ label: 'Open Wallet', href: '/dashboard/wallet' }, { label: 'Reset password', href: '/forgot-password' }], intent: 'security', chips: ['Payment PIN'] };
}

/* ---------- follow-ups: short messages that depend on what was just said ---------- */

function followUp(text: string, c: BotCtx): BotReply | null {
  const last = c.last ? BY_ID.get(c.last) : undefined;
  if (!last || ['hello', 'thanks', 'bye', 'about', 'security'].includes(last.id)) return null;
  const lastReply = typeof last.reply === 'function' ? last.reply({}, c) : last.reply;
  if (/^(yes|yeah|yep|yea|please|pls|go ahead|continue|more)$/.test(text)) {
    return { ...lastReply, text: 'Here is the quick way to do it. Tap an option below:', chips: lastReply.chips ?? ['Talk to a human'], intent: last.id };
  }
  if (/^(where|where to|where is it|link|the link|open it|open|show me|show|button|which page|which one)$/.test(text) && lastReply.links?.length) {
    return { text: 'Here you go:', links: lastReply.links, intent: last.id };
  }
  if (/^(how much|how much is it|price|the price|cost|minimum|min|what is the minimum)( is it| be it| be am| is am| now| again)?$/.test(text) && ['data', 'airtime', 'cable', 'electricity', 'isp', 'exam', 'jamb', 'pins'].includes(last.id)) {
    return { text: last.id === 'airtime' ? 'The minimum for airtime is ₦50. Prices and plans are shown on the request page before you pay.' : last.id === 'electricity' ? 'The minimum for electricity is ₦1,000. Prices and packages are shown before you pay.' : 'Prices are shown on the request page before you pay, and the price shown is the full amount you pay.', links: lastReply.links, intent: last.id };
  }
  if (/^((e|it|they|is) )?(no|nope|not working|still not working|still not|same|still|it didnt work|didnt work|not yet|nothing)$/.test(text) || /^(still|same) (problem|issue|error)$/.test(text)) {
    return { text: 'Sorry that did not solve it. A person can look at your account and order directly. Message our team on WhatsApp and the message will already say what we were discussing.', links: [humanLink(TOPIC[last.id], c.ref)], intent: 'human' };
  }
  return null;
}

/* ---------- the brain ---------- */

export function respond(input: string, ctxIn: BotCtx = NEW_CTX): { reply: BotReply; ctx: BotCtx } {
  const raw = input.trim().slice(0, 500);
  const ent = entities(raw);
  const ctx: BotCtx = { ...ctxIn, turns: ctxIn.turns + 1, network: ent.network || ctxIn.network, ref: ent.ref || ctxIn.ref };
  const done = (reply: BotReply, hitIntent?: string, miss = false) => ({ reply: { ...reply, intent: hitIntent ?? reply.intent }, ctx: { ...ctx, last: hitIntent ?? ctx.last, misses: miss ? ctx.misses + 1 : 0 } });

  if (!raw) return done({ text: 'Type your question and I will help. You can also tap one of these.', chips: START_CHIPS.slice(0, 4) }, undefined, true);

  const text = norm(raw);
  const tokens = text.split(' ').filter(Boolean);

  const safe = sensitive(raw, text);
  if (safe) return done(safe, 'security');

  const fu = followUp(text, ctx);
  if (fu) return done(fu, fu.intent);

  const scored = INTENTS.map(it => ({ it, s: score(it, tokens, text) + (it.id === ctx.last ? 0.25 : 0) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
  const PRICEY = ['data', 'airtime', 'cable', 'electricity', 'isp', 'exam', 'jamb', 'pins', 'services'];
  if (scored[0]?.it.id === 'price' && scored[1] && PRICEY.includes(scored[1].it.id) && scored[1].s >= 2) {
    scored[1].s = scored[0].s + 0.5; // the product named wins over the generic price answer
    [scored[0], scored[1]] = [scored[1], scored[0]];
  }
  const top = scored[0];

  // A bare order reference: show how to find it and offer a human.
  if (ent.ref && (!top || top.s < 2) && tokens.length <= 3) {
    return done({ text: `Thanks. I cannot look up orders from this chat, but ${ent.ref} is easy to find: open My Orders and tap it to see its status. If something is wrong with it, our team can check it for you.`, links: [{ label: 'My Orders', href: '/dashboard/orders' }, humanLink('my order', ent.ref)], chips: ['I was charged but not delivered'] }, 'orders');
  }

  if (top && top.s >= 1) {
    const second = scored[1];
    const quiet = ['thanks', 'hello', 'frustrated', 'bye'].includes(top.it.id);
    const unsure = !quiet && (top.s < 2 || (second && second.s >= 2 && second.s >= top.s * 0.85 && second.it.id !== top.it.id));
    if (unsure && second && second.s >= 1 && top.s < 3.5) {
      const picks = scored.slice(0, 3).map(x => x.it);
      return done({ text: top.s < 2 ? 'I think you might mean one of these. Tap the closest one:' : `Just to be sure, did you mean ${picks[0].label.toLowerCase()} or ${picks[1].label.toLowerCase()}?`, chips: [...picks.map(p => p.label), 'Talk to a human'].slice(0, 4) });
    }
    let reply = typeof top.it.reply === 'function' ? top.it.reply(ent, ctx) : top.it.reply;
    if (isPidgin(raw)) reply = flavour(reply, top.it.id);
    return done(reply, top.it.id);
  }

  // Nothing matched. Be honest, offer the most common paths, and escalate after repeated misses.
  const misses = ctx.misses + 1;
  const links = [humanLink(raw.length > 3 ? `this question: "${raw.slice(0, 140)}"` : undefined, ctx.ref)];
  return done(misses >= 2
    ? { text: 'I am still not getting this one, sorry. Our team can answer it properly, and the WhatsApp message already includes your question so you do not have to repeat it.', links, chips: START_CHIPS.slice(0, 3) }
    : { text: 'I am not sure about that one. Try one of these, or rephrase it in a few words (for example "buy MTN data" or "payment not delivered").', links, chips: START_CHIPS.slice(0, 4) }, undefined, true);
}

/** Backwards-compatible single-shot helper. */
export function answer(input: string): BotReply { return respond(input, NEW_CTX).reply; }
