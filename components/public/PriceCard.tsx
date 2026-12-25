import Link from 'next/link';
import type { PriceItem } from '@/lib/public-catalogue';

export default function PriceCard({ item }: { item: PriceItem }) {
  return (
    <div className="glass-lite flex flex-col rounded-2xl p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#eaf2ff] text-2xl" aria-hidden="true">{item.icon}</span>
        <span className={'rounded-full px-2.5 py-0.5 text-[11px] font-bold ' + (item.available ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500')}>{item.available ? 'Available' : 'Unavailable'}</span>
      </div>
      <h3 className="mt-3 text-[15px] font-black leading-snug text-[#0b1730]">{item.label}</h3>
      <p className="mt-1 text-xl font-black text-[#0757d5]">{item.price}</p>
      {item.note && <p className="mt-1 text-xs leading-snug text-slate-500">{item.note}</p>}
      <Link href={item.href} className="mt-4 inline-flex justify-center rounded-xl bg-[#0757d5] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#0646ad]">Proceed</Link>
    </div>
  );
}
