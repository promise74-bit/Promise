import Link from 'next/link';
import { Pin } from 'lucide-react';
import { UPDATE_CATEGORIES, categoryTone, safeLink, type UpdateRow } from '@/lib/updates';

const when = (d: string) => new Date(d).toLocaleDateString('en-NG', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', year: 'numeric' });

// Plain text with clickable links. Nothing from an update is ever inserted as HTML.
function Text({ text }: { text: string }) {
  const parts = text.split(/(https:\/\/[^\s<>"']+)/g);
  return <>{parts.map((p, i) => /^https:\/\//.test(p) && safeLink(p) ? <a key={i} href={p} target="_blank" rel="noreferrer noopener" className="font-semibold text-[#0757d5] underline break-all">{p}</a> : <span key={i}>{p}</span>)}</>;
}

export default function UpdatesList({ rows, empty = 'No updates yet. Check back soon.' }: { rows: UpdateRow[]; empty?: string }) {
  if (!rows.length) return <p className="glass rounded-2xl p-8 text-center text-sm text-slate-500">{empty}</p>;
  return (
    <ul className="space-y-3">
      {rows.map(u => {
        const link = safeLink(u.link_url);
        return (
          <li key={u.id} className="glass rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={'rounded-full px-2.5 py-0.5 font-bold ' + categoryTone(u.category)}>{UPDATE_CATEGORIES[u.category] ?? 'News'}</span>
              {u.pinned && <span className="inline-flex items-center gap-1 font-bold text-slate-500"><Pin size={12} /> Pinned</span>}
              <span className="ml-auto text-slate-400">{when(u.created_at)}</span>
            </div>
            <h3 className="mt-2 text-lg font-black leading-snug text-[#0b1730]">{u.title}</h3>
            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700"><Text text={u.body} /></p>
            {link && (link.startsWith('/') ? <Link href={link} className="mt-3 inline-block rounded-xl bg-[#0757d5] px-4 py-2 text-sm font-bold text-white">Open →</Link> : <a href={link} target="_blank" rel="noreferrer noopener" className="mt-3 inline-block rounded-xl bg-[#0757d5] px-4 py-2 text-sm font-bold text-white">Read more →</a>)}
          </li>
        );
      })}
    </ul>
  );
}
