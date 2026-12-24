// What the public (logged-out) price page shows. Every number uses the SAME formulas as checkout, so the price a visitor
// sees is the price they pay after signing in:
//   JAMB: list price + markup fee | Exam PINs: unit price + 5% (rounded up) | Data / TV: plan price + markup % (rounded up)
import { unstable_cache } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { buildServiceGroups } from '@/lib/app-nav';
import { feeFor, getMarkupRules, ruleLabel, type MarkupRule } from '@/lib/markup';
import { JAMB_SERVICE_PRICES } from '@/lib/jamb-prices';
import { getServicePresentation } from '@/lib/service-presentation';
import { EXAM_NAMES, examUnitPrices } from '@/lib/exam-prices';
import { cleanPlanName, planTypeLabel, prettyValidity } from '@/lib/data-plans';
import { getWoodpayCablePlans, getWoodpayDataPlans } from '@/lib/woodpay';

export type PriceItem = { key: string; icon: string; label: string; price: string; note?: string; href: string; available: boolean };
export type PriceGroup = { id: string; title: string; blurb: string; items: PriceItem[] };
export type PlanRow = { name: string; validity?: string; type?: string; price: number };
export type PublicCatalogue = { groups: PriceGroup[]; data: { network: string; label: string; plans: PlanRow[] }[]; tv: { provider: string; label: string; plans: PlanRow[] }[] };

export const naira = (n: number) => '₦' + Math.round(n).toLocaleString('en-NG');
export const examPrice = (unit: number) => unit + Math.ceil((unit * 5) / 100); // same as the order route: serviceFee(unit, 5)
const withFee = (rule: MarkupRule, base: number) => base + feeFor(rule, base);

export type CatalogueDeps = {
  services: { slug: string; title: string; category: string | null; price: number | null; price_type: string | null }[];
  rules: Record<'airtime' | 'data' | 'cable' | 'electricity' | 'jamb', MarkupRule>;
  examPrices: () => Promise<Record<string, number>>;
  dataPlans: (network: string) => Promise<{ name: string; price: number; validity: string; planType: string }[]>;
  cablePlans: (provider: string) => Promise<{ name: string; price: number }[]>;
};

const NETWORKS: [string, string][] = [['mtn', 'MTN'], ['airtel', 'Airtel'], ['glo', 'Glo'], ['9mobile', '9mobile']];
const TV: [string, string][] = [['dstv', 'DStv'], ['gotv', 'GOtv'], ['startimes', 'StarTimes']];
const safe = async <T,>(fn: () => Promise<T>, fallback: T): Promise<T> => { try { return await fn(); } catch (e) { console.error('[public-catalogue]', e instanceof Error ? e.message : e); return fallback; } };

export async function buildCatalogue(d: CatalogueDeps): Promise<PublicCatalogue> {
  const bySlug = new Map(d.services.map(s => [s.slug, s]));
  const icon = (slug: string, cat?: string | null) => getServicePresentation(slug, cat || '').icon;
  const groups: PriceGroup[] = [];

  // Exam scratch cards / result-checker PINs: live unit price + 5%
  const exams = await safe(d.examPrices, {} as Record<string, number>);
  const examItems: PriceItem[] = Object.keys(EXAM_NAMES).filter(k => (exams[k] || 0) > 0).map(k => ({ key: 'exam-' + k, icon: '🎓', label: `${EXAM_NAMES[k]} Result Checker PIN`, price: naira(examPrice(exams[k])), note: 'Emailed to you as soon as it is ready', href: '/services/exam-pins/request', available: true }));
  if (examItems.length) groups.push({ id: 'exams', title: 'Exam Scratch Cards', blurb: 'WAEC, NECO and NABTEB result checker PINs', items: examItems });

  // JAMB services and everything else that is listed in the services table
  for (const g of buildServiceGroups(d.services.map(s => ({ slug: s.slug, title: s.title, category: s.category })))) {
    if (g.id === 'buy') continue;
    const items: PriceItem[] = [];
    for (const i of g.items) {
      if (!i.slug || i.slug === 'exam-pins') continue;
      const s = bySlug.get(i.slug), list = JAMB_SERVICE_PRICES[i.slug];
      let price = 'Request a quote', note: string | undefined = 'Price confirmed when you request it';
      if (list != null) { price = naira(withFee(d.rules.jamb, list)); note = undefined; }
      else if (s?.price_type === 'fixed' && s.price != null && Number(s.price) > 0) { price = naira(Number(s.price)); note = undefined; }
      items.push({ key: i.slug, icon: icon(i.slug, s?.category), label: s?.title || i.label, price, note, href: i.href, available: true });
    }
    if (items.length) groups.push({ id: g.id, title: g.label, blurb: g.id === 'jamb' ? 'Results, admission letters, e-PINs and profile services' : 'Tap a service to see details and request it', items });
  }

  // Top-ups and bills (amount-based: from-prices plus the service fee, which is shown before paying)
  const top: PriceItem[] = [
    { key: 'airtime', icon: '📞', label: 'Airtime top-up', price: 'From ₦50', note: `All networks · ${ruleLabel(d.rules.airtime)} service fee, shown before you pay`, href: '/services/airtime-recharge/request', available: bySlug.has('airtime-recharge') },
    { key: 'electricity', icon: '💡', label: 'Electricity token', price: 'From ₦1,000', note: `All providers · ${ruleLabel(d.rules.electricity)} service fee, shown before you pay`, href: '/services/electricity-bill/request', available: bySlug.has('electricity-bill') },
    { key: 'data-pins', icon: '🎟️', label: 'Recharge card PINs', price: '₦100 – ₦20,000', note: 'Emailed to you when ready', href: '/services/data-pins/request', available: bySlug.has('data-pins') },
    { key: 'internet', icon: '🌐', label: 'Smile & Spectranet', price: 'See plans', note: 'Plans and prices shown after you sign in', href: '/services/internet-subscription/request', available: bySlug.has('internet-subscription') },
  ].filter(i => i.available);
  if (top.length) groups.push({ id: 'topups', title: 'Top-ups & Bills', blurb: 'Pay from your wallet in seconds', items: top });

  // Data bundles and TV plans: cheapest first, with our fee included, exactly as shown at checkout
  const data = (await Promise.all(NETWORKS.map(async ([network, label]) => {
    const plans = await safe(() => d.dataPlans(network), []);
    return { network, label, plans: plans.filter(p => p.price > 0).sort((a, b) => a.price - b.price).slice(0, 10).map(p => ({ name: cleanPlanName(p.name), validity: prettyValidity(p.validity), type: planTypeLabel(p.planType), price: withFee(d.rules.data, p.price) })) };
  }))).filter(n => n.plans.length);
  const tv = (await Promise.all(TV.map(async ([provider, label]) => {
    const plans = await safe(() => d.cablePlans(provider), []);
    return { provider, label, plans: plans.filter(p => p.price > 0).sort((a, b) => a.price - b.price).slice(0, 10).map(p => ({ name: p.name, price: withFee(d.rules.cable, p.price) })) };
  }))).filter(n => n.plans.length);

  return { groups, data, tv };
}

// Cached for 5 minutes so the public page is fast and does not hit WoodPay on every visit.
export const getPublicCatalogue = unstable_cache(async (): Promise<PublicCatalogue> => {
  const admin = createAdminClient();
  const [{ data: services }, rules] = await Promise.all([admin.from('services').select('slug,title,category,price,price_type').eq('active', true).order('sort_order'), getMarkupRules(admin)]);
  return buildCatalogue({
    services: services ?? [], rules, examPrices: examUnitPrices,
    dataPlans: network => getWoodpayDataPlans(network), cablePlans: provider => getWoodpayCablePlans(provider),
  });
}, ['public-catalogue-v1'], { revalidate: 300 });
