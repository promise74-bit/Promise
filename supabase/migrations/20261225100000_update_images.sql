-- Photos on updates (Admin > Updates). Safe to re-run. The storage bucket "update-images" is created automatically by the app.
alter table public.updates add column if not exists images text[] not null default '{}';
