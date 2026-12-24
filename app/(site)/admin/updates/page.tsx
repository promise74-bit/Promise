import { createAdminClient } from '@/lib/supabase/admin';
import { getAllUpdates } from '@/lib/updates';
import UpdatesManager from './UpdatesManager';

export const metadata = { title: 'Updates' };
export const dynamic = 'force-dynamic';

export default async function AdminUpdates() {
  const { rows, error } = await getAllUpdates(createAdminClient());
  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm sm:p-7">
      <h2 className="text-xl font-black">Updates &amp; news</h2>
      <p className="mt-1 text-sm text-slate-500">Post school updates and news, with photos. They appear in every customer&apos;s Updates tab and on the public Updates page, and each post has its own link that shows a preview with the photo when shared on Facebook or WhatsApp.</p>
      {error && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800"><b>Not set up yet.</b> Run <code>supabase/migrations/20261224100000_updates.sql</code> in the Supabase SQL Editor, then refresh this page.</p>}
      <div className="mt-5"><UpdatesManager rows={rows} /></div>
    </div>
  );
}
