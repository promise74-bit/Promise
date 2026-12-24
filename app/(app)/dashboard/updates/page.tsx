import type { Metadata } from 'next';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPublishedUpdates } from '@/lib/updates';
import UpdatesList from '@/components/UpdatesList';
import { getSiteUrl } from '@/lib/brevo';

export const metadata: Metadata = { title: 'Updates' };
export const dynamic = 'force-dynamic';

export default async function Updates() {
  const rows = await getPublishedUpdates(createAdminClient(), 50);
  return (
    <div>
      <p className="text-sm font-bold text-[#0757d5]">UPDATES</p>
      <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">School updates &amp; news</h1>
      <p className="mt-1 text-sm text-slate-600">Announcements from our team appear here first.</p>
      <div className="mt-5"><UpdatesList rows={rows} siteUrl={getSiteUrl()} /></div>
    </div>
  );
}
