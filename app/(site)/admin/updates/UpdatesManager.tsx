'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { UPDATE_CATEGORIES, categoryTone, type UpdateRow } from '@/lib/updates';

const blank = { id: '', title: '', body: '', category: 'school', link_url: '', pinned: false, published: true, notify: false, images: [] as string[] };
const MAX = 6;

// Phone photos are often 5 to 10 MB. Shrinking them here (longest side 1600px) keeps uploads fast and under the server limit.
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob: Blob | null = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
    return blob && (blob.size < file.size || file.size > 4_000_000) ? blob : file;
  } catch { return file; }
}

export default function UpdatesManager({ rows }: { rows: UpdateRow[] }) {
  const router = useRouter();
  const [f, setF] = useState(blank), [busy, setBusy] = useState(false), [uploading, setUploading] = useState(0), [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const editing = !!f.id;
  const set = (k: keyof typeof blank, v: any) => setF(x => ({ ...x, [k]: v }));

  async function call(method: string, payload: any, okText: string) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch('/api/admin/updates', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const d = await r.json();
      if (!r.ok) { setMsg({ ok: false, text: d.error || 'Something went wrong.' }); setBusy(false); return false; }
      setMsg({ ok: true, text: okText + (d.pushed ? ` Push sent to ${d.pushed.sent} of ${d.pushed.people} people.` : '') });
      router.refresh(); setBusy(false); return true;
    } catch { setMsg({ ok: false, text: 'Could not reach the server.' }); setBusy(false); return false; }
  }
  async function addPhotos(files: FileList | null) {
    const picked = Array.from(files || []).slice(0, MAX - f.images.length);
    if (!picked.length) return;
    setMsg(null); setUploading(n => n + picked.length);
    for (const file of picked) {
      try {
        const fd = new FormData(); fd.append('file', await shrink(file), 'photo.jpg');
        const r = await fetch('/api/admin/updates/upload', { method: 'POST', body: fd }); const d = await r.json().catch(() => ({}));
        if (!r.ok) setMsg({ ok: false, text: d.error || 'A photo could not be uploaded.' }); else setF(x => ({ ...x, images: [...x.images, d.url].slice(0, MAX) }));
      } catch { setMsg({ ok: false, text: 'A photo could not be uploaded. Check your connection.' }); }
      setUploading(n => n - 1);
    }
  }
  const dropPhoto = (u: string) => setF(x => ({ ...x, images: x.images.filter(i => i !== u) }));
  const makeCover = (u: string) => setF(x => ({ ...x, images: [u, ...x.images.filter(i => i !== u)] }));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (uploading) { setMsg({ ok: false, text: 'Please wait for the photos to finish uploading.' }); return; }
    const ok = await call(editing ? 'PATCH' : 'POST', f, editing ? 'Update saved.' : f.published ? 'Update posted. It is now visible to everyone.' : 'Saved as a draft.');
    if (ok) setF(blank);
  }
  const edit = (u: UpdateRow) => { setF({ id: u.id, title: u.title, body: u.body, category: u.category, link_url: u.link_url || '', pinned: u.pinned, published: u.published, notify: false, images: u.images ?? [] }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const input = 'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0757d5]';

  return (
    <div>
      <form onSubmit={save} className="rounded-2xl border border-slate-200 p-4 sm:p-5">
        <h3 className="font-black">{editing ? 'Edit update' : 'Post a new update'}</h3>
        <label className="mt-3 block text-sm font-bold">Title<input value={f.title} onChange={e => set('title', e.target.value)} maxLength={120} required className={input} placeholder="e.g. Post-UTME screening has started" /></label>
        <label className="mt-3 block text-sm font-bold">Message<textarea value={f.body} onChange={e => set('body', e.target.value)} maxLength={5000} required rows={5} className={input} placeholder="Write the update. Links starting with https:// become clickable." /></label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-bold">Category<select value={f.category} onChange={e => set('category', e.target.value)} className={input}>{Object.entries(UPDATE_CATEGORIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="block text-sm font-bold">Button link <span className="font-normal text-slate-400">(optional)</span><input value={f.link_url} onChange={e => set('link_url', e.target.value)} className={input} placeholder="https://… or /services" /></label>
        </div>
        <div className="mt-3">
          <p className="text-sm font-bold">Photos <span className="font-normal text-slate-400">(optional, up to {MAX}. The first one is the cover shown when the post is shared on Facebook.)</span></p>
          <div className="mt-2 flex flex-wrap gap-2">
            {f.images.map((u, i) => (
              <div key={u} className="relative h-24 w-24 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                <img src={u} alt="" className="h-full w-full object-cover" />
                {i === 0 ? <span className="absolute left-1 top-1 rounded-md bg-[#0757d5] px-1.5 py-0.5 text-[10px] font-black text-white">Cover</span> : <button type="button" onClick={() => makeCover(u)} className="absolute left-1 top-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-bold text-white">Make cover</button>}
                <button type="button" onClick={() => dropPhoto(u)} aria-label="Remove photo" className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/70 text-sm font-black leading-none text-white">×</button>
              </div>))}
            {Array.from({ length: uploading }).map((_, i) => <div key={'u' + i} className="grid h-24 w-24 animate-pulse place-items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs font-semibold text-slate-400">Uploading…</div>)}
            {f.images.length + uploading < MAX && <label className="grid h-24 w-24 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-slate-300 text-center text-xs font-bold text-slate-500 hover:border-[#0757d5] hover:text-[#0757d5]"><span>＋<br />Add photo</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={e => { addPhotos(e.target.files); e.target.value = ''; }} /></label>}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={f.pinned} onChange={e => set('pinned', e.target.checked)} className="h-4 w-4 accent-[#0757d5]" /> Pin to the top</label>
          <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={f.published} onChange={e => set('published', e.target.checked)} className="h-4 w-4 accent-[#0757d5]" /> Visible to everyone</label>
          {!editing && <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={f.notify} disabled={!f.published} onChange={e => set('notify', e.target.checked)} className="h-4 w-4 accent-[#0757d5]" /> Also send a push notification to everyone</label>}
        </div>
        {msg && <p role="status" className={'mt-3 rounded-xl p-3 text-sm font-semibold ' + (msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800')}>{msg.text}</p>}
        <div className="mt-4 flex gap-2"><button disabled={busy || uploading > 0} className="rounded-xl bg-[#0757d5] px-5 py-2.5 text-sm font-black text-white disabled:opacity-60">{busy ? 'Saving…' : editing ? 'Save changes' : f.published ? 'Post update' : 'Save draft'}</button>{editing && <button type="button" onClick={() => { setF(blank); setMsg(null); }} className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-bold">Cancel</button>}</div>
      </form>

      <h3 className="mt-7 font-black">All updates <span className="text-sm font-semibold text-slate-400">({rows.length})</span></h3>
      {rows.length === 0 ? <p className="mt-3 rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">Nothing posted yet.</p> :
        <ul className="mt-3 space-y-2">{rows.map(u => (
          <li key={u.id} className="rounded-2xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center gap-2 text-xs"><span className={'rounded-full px-2.5 py-0.5 font-bold ' + categoryTone(u.category)}>{UPDATE_CATEGORIES[u.category]}</span>{u.pinned && <span className="font-bold text-slate-500">📌 Pinned</span>}{!u.published && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-bold text-slate-500">Draft</span>}<span className="ml-auto text-slate-400">{new Date(u.created_at).toLocaleDateString('en-NG', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', year: 'numeric' })}</span></div>
            <div className="mt-1.5 flex gap-3">{u.images[0] && <img src={u.images[0]} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />}<div className="min-w-0"><p className="font-black">{u.title}{u.images.length > 0 && <span className="ml-2 text-xs font-semibold text-slate-400">📷 {u.images.length}</span>}</p><p className="mt-0.5 line-clamp-2 whitespace-pre-wrap text-sm text-slate-600">{u.body}</p></div></div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
              <button onClick={() => edit(u)} className="rounded-lg bg-slate-100 px-3 py-1.5">Edit</button>
              {u.published && <a href={`/updates/${u.id}`} target="_blank" rel="noreferrer" className="rounded-lg bg-slate-100 px-3 py-1.5">View &amp; share</a>}
              <button disabled={busy} onClick={() => call('PATCH', { id: u.id, quick: true, pinned: !u.pinned }, u.pinned ? 'Unpinned.' : 'Pinned to the top.')} className="rounded-lg bg-slate-100 px-3 py-1.5">{u.pinned ? 'Unpin' : 'Pin'}</button>
              <button disabled={busy} onClick={() => call('PATCH', { id: u.id, quick: true, published: !u.published }, u.published ? 'Hidden from users.' : 'Now visible to everyone.')} className="rounded-lg bg-slate-100 px-3 py-1.5">{u.published ? 'Hide' : 'Publish'}</button>
              <button disabled={busy} onClick={() => { if (window.confirm('Delete this update for good?')) call('DELETE', { id: u.id }, 'Deleted.'); }} className="rounded-lg bg-red-50 px-3 py-1.5 text-red-700">Delete</button>
            </div></li>))}</ul>}
    </div>
  );
}
