-- Tips & offers push notifications ("promos"). Safe to re-run. Run once in the Supabase SQL Editor.
-- Customers who already enabled alerts stay OFF for promos until they say yes (the app asks them once).
-- New opt-ins see the "tips & offers" wording and default to ON.
alter table public.push_subscriptions add column if not exists promos boolean not null default false;
alter table public.push_subscriptions alter column promos set default true;

-- Every promo sent, so we can cap how often someone is messaged and avoid repeating a message.
create table if not exists public.promo_push_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  template_id text not null,
  sent_at timestamptz not null default now()
);
create index if not exists promo_push_log_user_sent_idx on public.promo_push_log(user_id, sent_at desc);
alter table public.promo_push_log enable row level security;  -- no policies: only the server can read or write
