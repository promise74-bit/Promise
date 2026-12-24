import { createAdminClient } from '@/lib/supabase/admin';
import UpdatesManager from './UpdatesManager';
import type { UpdateRow } from '@/lib/updates';

export const metadata = { title: 'Updates' };
export const dynamic = 'force-dynamic';

export default async function AdminUpdates() {
  const { data, error } = await createAdminClient().from('updates').select('id,title,body,category,link_url,pinned,published,created_at').order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(200);
  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm sm:p-7">
      <h2 className="text-xl font-black">Updates &amp; news</h2>
      <p className="mt-1 text-sm text-slate-500">Post school updates and news. They appear in every customer&apos;s Updates tab and on the public Updates page.</p>
      {error && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800"><b>Not set up yet.</b> Run <code>supabase/migrations/20261224100000_updates.sql</code> in the Supabase SQL Editor, then refresh this page.</p>}
      <div className="mt-5"><UpdatesManager rows={(data ?? []) as UpdateRow[]} /></div>
    </div>
  );
}
