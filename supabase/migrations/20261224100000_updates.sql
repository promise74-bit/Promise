-- School updates and news that the admin posts for all users (Admin > Updates). Safe to re-run.
-- Run once in the Supabase SQL Editor.
create table if not exists public.updates (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 120),
  body text not null check (char_length(body) between 1 and 5000),
  category text not null default 'news' check (category in ('school', 'news', 'notice')),
  link_url text,
  pinned boolean not null default false,
  published boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists updates_feed_idx on public.updates (published, pinned desc, created_at desc);
alter table public.updates enable row level security;
-- Anyone (even before logging in) can read published updates. Only the server (admin) can write.
drop policy if exists "published updates are public" on public.updates;
create policy "published updates are public" on public.updates for select using (published = true);
