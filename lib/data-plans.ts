// Display helpers for data plans (WoodPay sends a "type" such as SME, Gifting or Social).
export function planTypeLabel(raw?: string | null): string {
  const t = String(raw ?? '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  if (/^socials?$/i.test(t)) return 'Social Bundle';
  return t.split(' ').map(w => /^(sme\d*|cg|xtra)$/i.test(w) ? w.toUpperCase() : /^gift/i.test(w) ? 'Gifting' : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}

/** Badge colours per plan family, so a customer can tell SME, Gifting and Social bundles apart at a glance. */
export function planTypeTone(raw?: string | null): string {
  const t = String(raw ?? '').toLowerCase();
  if (t.includes('social')) return 'bg-pink-100 text-pink-700';
  if (t.includes('sme')) return 'bg-blue-100 text-blue-700';
  if (t.includes('gift')) return 'bg-purple-100 text-purple-700';
  if (t.includes('corporate')) return 'bg-amber-100 text-amber-800';
  if (/awoof|coupon|promo|special/.test(t)) return 'bg-emerald-100 text-emerald-700';
  return 'bg-slate-100 text-slate-600';
}

// WoodPay often hides the plan type inside the text, e.g. validity "30Days (SME)". Read it out of there.
const TYPE_HINTS: [RegExp, string][] = [
  [/\bsocials?\b/i, 'Social Bundle'], [/\bsme\s*\d*\b/i, 'SME'], [/\bcorporate\b|\bcg\b/i, 'Corporate Gifting'],
  [/\bgift(?:ing)?\b/i, 'Gifting'], [/\bawoof\b/i, 'Awoof'], [/\bcoupons?\b/i, 'Data Coupon'], [/\bxtra\s*data\b/i, 'XtraData'],
];
export function inferPlanType(...texts: Array<string | null | undefined>): string {
  const t = texts.filter(Boolean).join(' ');
  for (const [re, label] of TYPE_HINTS) if (re.test(t)) return label;
  return '';
}

/** "30Days (SME)" -> "30 days", "2days" -> "2 days", "1 Day" -> "1 day". Anything unrecognised is returned tidied but unchanged. */
export function prettyValidity(v?: string | null): string {
  const t = String(v ?? '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  const m = t.match(/^(\d+)\s*(d|days?|w|weeks?|m|months?|hrs?|hours?)\b\.?(?:\s+(?:sme|gifting|social|awoof|corporate|cg|coupon)\b.*)?$/i);
  if (!m) return t;
  const n = Number(m[1]), u = m[2].toLowerCase();
  const unit = u.startsWith('d') ? 'day' : u.startsWith('w') ? 'week' : u.startsWith('m') ? 'month' : 'hour';
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}

/** Drops a trailing "(SME)" style label from a plan name; the type is shown as its own badge. */
export const cleanPlanName = (n?: string | null) => String(n ?? '').replace(/\s*\([^)]*\)\s*$/, '').trim();

export type Duration = 'daily' | 'weekly' | 'monthly' | 'other';
export const DURATION_LABEL: Record<Duration, string> = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', other: 'Other' };
export function validityBucket(v?: string | null): Duration {
  const t = String(v ?? '').toLowerCase();
  let days = NaN, m: RegExpMatchArray | null;
  if ((m = t.match(/(\d+)\s*(?:hrs?|hours?)/))) days = Number(m[1]) / 24;
  else if ((m = t.match(/(\d+)\s*(?:months?|mo\b)/))) days = Number(m[1]) * 30;
  else if ((m = t.match(/(\d+)\s*(?:weeks?|wks?)/))) days = Number(m[1]) * 7;
  else if ((m = t.match(/(\d+)\s*(?:d\b|days?)/))) days = Number(m[1]);
  else if (/\bdaily\b/.test(t)) days = 1; else if (/\bweekly\b/.test(t)) days = 7; else if (/\bmonthly\b/.test(t)) days = 30;
  if (!Number.isFinite(days)) return 'other';
  return days <= 3 ? 'daily' : days <= 14 ? 'weekly' : 'monthly';
}
