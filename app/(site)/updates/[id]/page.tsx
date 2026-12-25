import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import { getSiteUrl } from '@/lib/brevo';
import { UPDATE_CATEGORIES, categoryTone, getUpdate, postMetadata, safeLink } from '@/lib/updates';
import { Text } from '@/components/UpdatesList';
import ShareButtons from '@/components/ShareButtons';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ id: string }> };

// This is what Facebook's crawler reads (title, description, photo), so it is generated on the server for every post.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const u = await getUpdate(createAdminClient(), (await params).id);
  return u ? postMetadata(u, getSiteUrl()) : { title: 'Update not found', robots: { index: false } };
}

export default async function Post({ params }: Props) {
  const { id } = await params;
  const u = await getUpdate(createAdminClient(), id);
  if (!u) notFound();
  const link = safeLink(u.link_url), url = `${getSiteUrl()}/updates/${u.id}`;
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/updates" className="text-sm font-bold text-[#0757d5]">← All updates</Link>
      <article className="mt-4">
        <div className="flex flex-wrap items-center gap-2 text-xs"><span className={'rounded-full px-2.5 py-0.5 font-bold ' + categoryTone(u.category)}>{UPDATE_CATEGORIES[u.category] ?? 'News'}</span><time dateTime={u.created_at} className="text-slate-400">{new Date(u.created_at).toLocaleDateString('en-NG', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'long', year: 'numeric' })}</time></div>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[#0b1730]">{u.title}</h1>
        {u.images.length > 0 && (
          <div className="mt-5 space-y-3">
            <a href={u.images[0]} target="_blank" rel="noreferrer noopener"><img src={u.images[0]} alt={u.title} decoding="async" className="w-full rounded-2xl bg-slate-100 object-cover" /></a>
            {u.images.length > 1 && <div className="grid grid-cols-2 gap-3">{u.images.slice(1).map(src => <a key={src} href={src} target="_blank" rel="noreferrer noopener"><img src={src} alt="" loading="lazy" decoding="async" className="aspect-[4/3] w-full rounded-xl bg-slate-100 object-cover" /></a>)}</div>}
          </div>)}
        <p className="mt-5 whitespace-pre-wrap text-base leading-relaxed text-slate-800"><Text text={u.body} /></p>
        {link && (link.startsWith('/') ? <Link href={link} className="mt-5 inline-block rounded-xl bg-[#0757d5] px-5 py-2.5 text-sm font-bold text-white">Open →</Link> : <a href={link} target="_blank" rel="noreferrer noopener" className="mt-5 inline-block rounded-xl bg-[#0757d5] px-5 py-2.5 text-sm font-bold text-white">Read more →</a>)}
        <div className="glass-lite mt-8 rounded-2xl p-4"><p className="mb-2 text-sm font-black text-[#0b1730]">Share this post</p><ShareButtons url={url} title={u.title} /></div>
      </article>
      <p className="mt-8 text-center text-sm text-slate-500"><Link href="/prices" className="font-bold text-[#0757d5]">See services &amp; prices</Link> · <Link href="/login" className="font-bold text-[#0757d5]">Log in</Link></p>
    </main>
  );
}
