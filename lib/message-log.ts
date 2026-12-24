import { createAdminClient } from '@/lib/supabase/admin';

export type MessageLogRow = { channel: 'email' | 'push'; kind: string; user_id?: string | null; recipient?: string | null; title?: string | null; status: 'sent' | 'failed' | 'skipped'; detail?: string | null };

/** Writes one line to the admin message log. Never throws: logging must not break sending. */
export async function logMessage(row: MessageLogRow) {
  try {
    const { error } = await createAdminClient().from('message_log').insert({ ...row, title: row.title?.slice(0, 200), detail: row.detail?.slice(0, 400) });
    if (error) console.error('[message-log] insert failed (has the message_log SQL been run?)', error.message);
  } catch (e) { console.error('[message-log] failed', e instanceof Error ? e.message : e); }
}
