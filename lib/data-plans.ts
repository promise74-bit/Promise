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
