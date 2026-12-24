-- Record of every email and push notification the system sends (and every failure), shown in Admin > Notifications.
-- Also holds who has unsubscribed from daily emails. Safe to re-run. Run once in the Supabase SQL Editor.
create table if not exists public.message_log (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('email', 'push')),
  kind text not null default 'other',        -- daily-email, order, alert, promo, reminder, test ...
  user_id uuid references public.profiles(id) on delete set null,
  recipient text,                             -- email address, or "2 devices"
  title text,
  status text not null check (status in ('sent', 'failed', 'skipped')),
  detail text,                                -- error text, HTTP codes, template id
  created_at timestamptz not null default now()
);
create index if not exists message_log_created_idx on public.message_log (created_at desc);
create index if not exists message_log_channel_idx on public.message_log (channel, created_at desc);
create index if not exists message_log_user_idx on public.message_log (user_id, created_at desc);
create index if not exists message_log_kind_idx on public.message_log (kind, created_at desc);
alter table public.message_log enable row level security;   -- no policies: only the server can read or write

create table if not exists public.email_optouts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.email_optouts enable row level security;
