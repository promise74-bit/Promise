import type { Metadata } from 'next';
import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPublishedUpdates } from '@/lib/updates';
import UpdatesList from '@/components/UpdatesList';
import { getSiteUrl } from '@/lib/brevo';

export const metadata: Metadata = { title: 'News & Updates', description: 'School updates and news from Promise Computer Research.' };
export const dynamic = 'force-dynamic';

export default async function PublicUpdates() {
  const rows = await getPublishedUpdates(createAdminClient(), 50);
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-xs font-bold uppercase tracking-widest text-[#0757d5]">Latest</p>
      <h1 className="mt-1 text-3xl font-black text-[#0b1730]">News &amp; Updates</h1>
      <p className="mt-2 text-sm text-slate-600">School updates, announcements and news from our team.</p>
      <div className="mt-6"><UpdatesList rows={rows} siteUrl={getSiteUrl()} /></div>
      <p className="mt-8 text-center text-sm text-slate-500"><Link href="/prices" className="font-bold text-[#0757d5]">See services &amp; prices</Link> · <Link href="/login" className="font-bold text-[#0757d5]">Log in</Link></p>
    </main>
  );
}
