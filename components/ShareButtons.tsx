'use client';

import { useEffect, useState } from 'react';
import { Link2, Share2 } from 'lucide-react';

// Share a post. `url` is the full public link of the post (it is what Facebook reads the preview from).
export default function ShareButtons({ url, title, compact = false }: { url: string; title: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false), [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function'), []);
  const e = encodeURIComponent;
  const base = (compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm') + ' inline-flex items-center gap-1.5 rounded-xl font-bold transition';
  async function copy() {
    try { await navigator.clipboard.writeText(url); } catch { const t = document.createElement('textarea'); t.value = url; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch { /* ignore */ } t.remove(); }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Share this post">
      <a href={`https://www.facebook.com/sharer/sharer.php?u=${e(url)}`} target="_blank" rel="noreferrer noopener" className={base + ' bg-[#1877f2] text-white hover:opacity-90'}>Facebook</a>
      <a href={`https://wa.me/?text=${e(title + ' ' + url)}`} target="_blank" rel="noreferrer noopener" className={base + ' bg-[#25d366] text-white hover:opacity-90'}>WhatsApp</a>
      <button type="button" onClick={copy} className={base + ' border border-slate-200 bg-white text-slate-700 hover:border-slate-400'}><Link2 size={compact ? 13 : 15} />{copied ? 'Link copied' : 'Copy link'}</button>
      {canShare && <button type="button" onClick={() => navigator.share({ title, url }).catch(() => null)} className={base + ' border border-slate-200 bg-white text-slate-700 hover:border-slate-400'}><Share2 size={compact ? 13 : 15} />Share…</button>}
    </div>
  );
}
