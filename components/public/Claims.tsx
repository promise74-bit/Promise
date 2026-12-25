import { CLAIMS } from '@/lib/claims';

export default function Claims({ title = 'Why choose Promise?' }: { title?: string }) {
  return (
    <section aria-labelledby="why-title" className="mx-auto max-w-5xl px-4 py-10">
      <p className="text-center text-xs font-bold uppercase tracking-widest text-[#0757d5]">Our advantage</p>
      <h2 id="why-title" className="mt-1 text-center text-2xl font-black text-[#0b1730] sm:text-3xl">{title}</h2>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CLAIMS.map(c => (
          <div key={c.title} className="glass-lite rounded-2xl p-5">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#eaf2ff] text-2xl" aria-hidden="true">{c.icon}</span>
            <h3 className="mt-3 text-base font-black text-[#0b1730]">{c.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">{c.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
