'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import RemoteImg from '@/components/ui/RemoteImg';
import { GROUP_IMAGES, IMAGES } from '@/lib/images';
import { BookOpen, Building2, ChevronRight, FileText, GraduationCap, Grid2X2, Phone, School, Search } from 'lucide-react';

export type HubItem = { label: string; href: string; icon: string; price: string };
export type HubGroup = { id: string; label: string; icon: string; blurb: string; layout: 'grid' | 'list'; items: HubItem[] };
const ICONS: Record<string, any> = { phone: Phone, cap: GraduationCap, file: FileText, school: School, docs: FileText, book: BookOpen, building: Building2, grid: Grid2X2 };

export default function ServiceHub({ groups }: { groups: HubGroup[] }) {
  const [q, setQ] = useState('');
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return groups;
    return groups.map(g => ({ ...g, items: g.items.filter(i => (i.label + ' ' + g.label).toLowerCase().includes(t)) })).filter(g => g.items.length);
  }, [q, groups]);

  return (
    <div>
      <div className="relative mb-5 overflow-hidden rounded-3xl bg-gradient-to-br from-[#0757d5] to-[#0b1730] p-5 text-white sm:p-7">
        <RemoteImg src={IMAGES.hero} className="absolute inset-0 h-full w-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0b1730]/80 to-[#0757d5]/40" />
        <div className="relative"><p className="text-xs font-bold uppercase tracking-widest text-blue-100">Everything in one wallet</p><h1 className="mt-1 text-2xl font-black sm:text-3xl">What do you need today?</h1></div>
        <div className="relative mt-4">
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search services (e.g. airtime, JAMB, NECO)" className="glass-strong w-full rounded-2xl py-3 pl-11 pr-4 text-sm outline-none focus:border-[#0757d5]" />
        </div>
      </div>

      {shown.length === 0 && <p className="glass-lite mt-6 rounded-2xl border-dashed p-8 text-center text-sm text-slate-500">No service matches “{q}”. Try a different word or contact us on WhatsApp.</p>}

      <div className="mt-6 space-y-8">
        {shown.map(g => {
          const Icon = ICONS[g.icon] || Grid2X2;
          return (
            <section key={g.id}>
              <div className="relative mb-3 overflow-hidden rounded-2xl bg-gradient-to-r from-[#0757d5] to-[#0b1730]">
                {GROUP_IMAGES[g.id] && <RemoteImg src={GROUP_IMAGES[g.id]} className="absolute inset-0 h-full w-full object-cover opacity-50" />}
                <div className="absolute inset-0 bg-gradient-to-r from-[#0b1730]/85 via-[#0b1730]/55 to-transparent" />
                <div className="relative flex items-center gap-3 p-3.5 text-white">
                  <span className="grid h-10 w-10 place-items-center rounded-xl border border-white/40 bg-white/20 backdrop-blur"><Icon size={20} /></span>
                  <div><h2 className="text-lg font-black leading-tight">{g.label}</h2><p className="text-xs text-blue-100">{g.blurb}</p></div>
                </div>
              </div>
              {g.layout === 'grid' ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {g.items.map(i => (
                    <Link key={i.href} href={i.href} className="group flex flex-col items-center glass-lite rounded-2xl p-4 text-center transition hover:-translate-y-0.5 hover:bg-white/80">
                      <span className="grid h-12 w-12 place-items-center rounded-full bg-[#f0f6ff] text-2xl">{i.icon}</span>
                      <span className="mt-2 text-sm font-bold text-slate-800">{i.label}</span>
                      <span className="mt-1 text-[11px] font-semibold text-[#0757d5]">{i.price}</span>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="glass-lite divide-y divide-white/70 overflow-hidden rounded-2xl">
                  {g.items.map(i => (
                    <Link key={i.href} href={i.href} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-white/60">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#f0f6ff] text-lg">{i.icon}</span>
                      <span className="min-w-0 flex-1 text-sm font-semibold text-slate-800">{i.label}</span>
                      <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-[#0757d5]">{i.price}</span>
                      <ChevronRight size={16} className="shrink-0 text-slate-300" />
                    </Link>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
