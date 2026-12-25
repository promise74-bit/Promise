import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LogIn, MessageCircle, Smartphone, Wifi, Zap, Tv, GraduationCap, ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import FeedbackBox from '@/components/FeedbackBox';
import RemoteImg from '@/components/ui/RemoteImg';
import { IMAGES } from '@/lib/images';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPublicCatalogue } from '@/lib/public-catalogue';
import { getPublishedUpdates } from '@/lib/updates';
import PriceCard from '@/components/public/PriceCard';
import Claims from '@/components/public/Claims';
import UpdatesList from '@/components/UpdatesList';
import { getSiteUrl } from '@/lib/brevo';

export const dynamic = 'force-dynamic';

const WA = 'https://wa.me/2347058391188';
const perks = [
  [Smartphone, 'Airtime & Data'], [Wifi, 'Internet plans'], [Tv, 'Cable TV'],
  [Zap, 'Electricity'], [GraduationCap, 'Exam & JAMB'], [ShieldCheck, 'PIN-secured wallet'],
] as const;

// Public home page. Visitors can see prices, claims and the latest news before they sign in.
export default async function Landing() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect('/dashboard');
  const [cat, updates] = await Promise.all([getPublicCatalogue().catch(() => null), getPublishedUpdates(createAdminClient(), 3)]);
  const featured = (cat?.groups ?? []).filter(g => ['exams', 'jamb', 'topups'].includes(g.id)).flatMap(g => g.items.slice(0, g.id === 'jamb' ? 3 : 3)).slice(0, 6);
  return (
    <main className="relative overflow-hidden bg-gradient-to-b from-[#eaf2ff] via-white to-white">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[780px] overflow-hidden" aria-hidden="true"><RemoteImg src={IMAGES.heroSm} className="h-full w-full object-cover" /><div className="absolute inset-0 bg-gradient-to-b from-[#eaf2ff]/80 via-white/85 to-white" /></div>
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#0757d5]/10 blur-3xl" />
      <div className="pointer-events-none absolute -left-24 top-[520px] h-72 w-72 rounded-full bg-sky-300/20 blur-3xl" />
      <div className="relative mx-auto flex min-h-[82vh] w-full max-w-md flex-col items-center justify-center px-5 py-12 text-center">
        <Image src="/logo.png" alt="Promise Computer Research" width={96} height={96} className="h-24 w-24 glass-lite rounded-3xl object-contain p-2" priority unoptimized />
        <span className="mt-6 glass-lite rounded-full px-3 py-1 text-xs font-bold text-[#0757d5]">Ekpoma, Edo State</span>
        <h1 className="mt-4 text-4xl font-black leading-tight tracking-tight text-[#0b1730]">Promise <span className="text-[#0757d5]">Computer Research</span></h1>
        <p className="mt-3 text-base leading-7 text-slate-600">Fast, reliable airtime, data, bills, exam PINs and JAMB services, all from one wallet.</p>

        <FeedbackBox />

        <div className="mt-8 grid w-full gap-3">
          <Link href="/login" className="flex items-center justify-center gap-2 rounded-2xl bg-[#0757d5] px-6 py-5 text-lg font-black text-white shadow-lg shadow-blue-600/25 transition hover:bg-[#0646ad] active:scale-[.98]"><LogIn size={22} /> Log in</Link>
          <a href={WA} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-6 py-5 text-lg font-black text-white shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-600 active:scale-[.98]"><MessageCircle size={22} /> Contact us</a>
          <Link href="/register" className="rounded-2xl border-2 border-[#0757d5] bg-white px-6 py-3.5 text-base font-bold text-[#0757d5] hover:bg-blue-50">New here? Create an account</Link>
        </div>

        <ul className="mt-10 grid w-full grid-cols-2 gap-3 text-left">
          {perks.map(([Icon, label]) => (
            <li key={label} className="flex items-center gap-3 glass-lite rounded-2xl p-3 text-sm font-bold text-slate-700">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#0757d5]"><Icon size={18} /></span>{label}
            </li>
          ))}
        </ul>

        <div className="mt-6 grid w-full grid-cols-3 gap-2">
          {[[IMAGES.phone, 'Airtime & data'], [IMAGES.students, 'Exams & school'], [IMAGES.laptop, 'Online services']].map(([src, label]) => (
            <div key={label} className="glass-lite relative aspect-[3/4] overflow-hidden rounded-2xl bg-gradient-to-b from-blue-100 to-blue-200 p-0">
              <RemoteImg src={src} className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0b1730]/85 to-transparent p-2 pt-8 text-left text-[11px] font-bold leading-tight text-white">{label}</div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[10px] text-slate-400">Photos from Unsplash</p>
      </div>
          {updates.length > 0 && <section className="relative mx-auto max-w-3xl px-4 pb-6"><div className="mb-3 flex items-end justify-between"><h2 className="text-lg font-black text-[#0b1730]">Latest updates</h2><Link href="/updates" className="text-sm font-bold text-[#0757d5]">See all →</Link></div><UpdatesList rows={updates} siteUrl={getSiteUrl()} /></section>}
      {featured.length > 0 && <section className="relative mx-auto max-w-5xl px-4 py-8"><div className="flex items-end justify-between"><div><p className="text-xs font-bold uppercase tracking-widest text-[#0757d5]">Our services</p><h2 className="text-2xl font-black text-[#0b1730]">Popular services &amp; prices</h2></div><Link href="/prices" className="text-sm font-bold text-[#0757d5]">See all prices →</Link></div><div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{featured.map(i => <PriceCard key={i.key} item={i} />)}</div></section>}
      <div className="relative"><Claims /></div>
    </main>
  );
}
