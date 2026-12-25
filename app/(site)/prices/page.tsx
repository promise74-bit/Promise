import type { Metadata } from 'next';
import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPublicCatalogue, naira, type PublicCatalogue } from '@/lib/public-catalogue';
import { getPublishedUpdates } from '@/lib/updates';
import PriceCard from '@/components/public/PriceCard';
import Claims from '@/components/public/Claims';
import UpdatesList from '@/components/UpdatesList';
import { getSiteUrl } from '@/lib/brevo';

export const metadata: Metadata = { title: 'Services & Prices', description: 'See what you pay for airtime, data, exam PINs, JAMB services and more before you sign up.' };
export const dynamic = 'force-dynamic';

export default async function Prices() {
  const [cat, updates]: [PublicCatalogue | null, Awaited<ReturnType<typeof getPublishedUpdates>>] = await Promise.all([getPublicCatalogue().catch(() => null), getPublishedUpdates(createAdminClient(), 3)]);
  const tabs = [...(cat?.groups ?? []).map(g => [g.id, g.title]), ...(cat?.data.length ? [['data', 'Data bundles']] : []), ...(cat?.tv.length ? [['tv', 'TV plans']] : [])];
  return (
    <main>
      <section className="bg-gradient-to-br from-[#0757d5] to-[#0b1730] px-4 py-12 text-center text-white">
        <p className="text-xs font-bold uppercase tracking-widest text-blue-100">Services &amp; prices</p>
        <h1 className="mx-auto mt-2 max-w-2xl text-3xl font-black sm:text-4xl">See exactly what you will pay, before you sign up</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-blue-100">Exam PINs, JAMB services, data, airtime, TV and electricity. Prices below are the ones you pay at checkout.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/register" className="rounded-xl bg-white px-6 py-3 text-sm font-black text-[#0757d5]">Create account</Link>
          <Link href="/login" className="rounded-xl border border-white/50 px-6 py-3 text-sm font-bold text-white">Log in</Link>
        </div>
      </section>

      {updates.length > 0 && <section className="mx-auto max-w-5xl px-4 pt-8"><div className="mb-3 flex items-end justify-between"><h2 className="text-lg font-black text-[#0b1730]">Latest updates</h2><Link href="/updates" className="text-sm font-bold text-[#0757d5]">See all →</Link></div><UpdatesList rows={updates} siteUrl={getSiteUrl()} /></section>}

      {tabs.length > 1 && <nav aria-label="Jump to" className="sticky top-16 z-30 border-b border-slate-100 bg-white/90 backdrop-blur"><div className="mx-auto flex max-w-5xl gap-2 overflow-x-auto px-4 py-2.5">{tabs.map(([id, label]) => <a key={id} href={'#' + id} className="shrink-0 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:border-[#0757d5] hover:text-[#0757d5]">{label}</a>)}</div></nav>}

      {!cat || (!cat.groups.length && !cat.data.length && !cat.tv.length)
        ? <p className="mx-auto my-10 max-w-md rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">Prices are loading slowly right now. Please try again in a minute, or <Link href="/login" className="font-bold text-[#0757d5]">log in</Link> to see them.</p>
        : <div className="mx-auto max-w-5xl space-y-10 px-4 py-8">
          {cat.groups.map(g => (
            <section key={g.id} id={g.id} className="scroll-mt-32">
              <h2 className="text-xl font-black text-[#0b1730]">{g.title}</h2><p className="text-sm text-slate-500">{g.blurb}</p>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{g.items.map(i => <PriceCard key={i.key} item={i} />)}</div>
            </section>))}

          {cat.data.length > 0 && <section id="data" className="scroll-mt-32"><h2 className="text-xl font-black text-[#0b1730]">Data bundles</h2><p className="text-sm text-slate-500">Cheapest plans on each network. More plans (SME, Gifting, Social Bundle and more) are available after you sign in.</p>
            <div className="mt-3 grid gap-3 md:grid-cols-2">{cat.data.map((n, idx) => (
              <details key={n.network} open={idx === 0} className="glass-lite rounded-2xl p-4"><summary className="cursor-pointer text-base font-black text-[#0b1730]">{n.label} <span className="text-xs font-semibold text-slate-400">from {naira(n.plans[0].price)}</span></summary>
                <ul className="mt-3 divide-y divide-slate-100">{n.plans.map((p, i) => <li key={i} className="flex items-center justify-between gap-3 py-2 text-sm"><span><b>{p.name}</b>{p.validity ? <span className="text-slate-500"> · {p.validity}</span> : null}{p.type ? <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">{p.type}</span> : null}</span><span className="shrink-0 font-black text-[#0757d5]">{naira(p.price)}</span></li>)}</ul>
                <Link href="/services/data-subscription/request" className="mt-3 inline-block rounded-xl bg-[#0757d5] px-4 py-2 text-sm font-bold text-white">Proceed</Link></details>))}</div></section>}

          {cat.tv.length > 0 && <section id="tv" className="scroll-mt-32"><h2 className="text-xl font-black text-[#0b1730]">TV subscriptions</h2><p className="text-sm text-slate-500">DStv, GOtv and StarTimes. We verify your smartcard number before you pay.</p>
            <div className="mt-3 grid gap-3 md:grid-cols-3">{cat.tv.map((n, idx) => (
              <details key={n.provider} open={idx === 0} className="glass-lite rounded-2xl p-4"><summary className="cursor-pointer text-base font-black text-[#0b1730]">{n.label}</summary>
                <ul className="mt-3 divide-y divide-slate-100">{n.plans.map((p, i) => <li key={i} className="flex items-center justify-between gap-3 py-2 text-sm"><span className="font-semibold">{p.name}</span><span className="shrink-0 font-black text-[#0757d5]">{naira(p.price)}</span></li>)}</ul>
                <Link href={`/services/${n.provider}-subscription/request`} className="mt-3 inline-block rounded-xl bg-[#0757d5] px-4 py-2 text-sm font-bold text-white">Proceed</Link></details>))}</div></section>}
        </div>}

      <Claims />
      <section className="mx-auto max-w-3xl px-4 pb-16 text-center"><div className="glass-lite rounded-3xl p-8"><h2 className="text-2xl font-black text-[#0b1730]">Ready to get started?</h2><p className="mt-2 text-sm text-slate-600">Create your account, fund your wallet once, and pay for anything in a few taps.</p><div className="mt-5 flex flex-wrap justify-center gap-3"><Link href="/register" className="rounded-xl bg-[#0757d5] px-6 py-3 text-sm font-black text-white">Create account</Link><Link href="/login" className="rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-700">Log in</Link></div></div></section>
    </main>
  );
}
