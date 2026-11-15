-- Home Training: one row per account holding that person's data.
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

create table if not exists public.app_state (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

-- Row Level Security: a signed-in person can only see and change their own row.
alter table public.app_state enable row level security;

drop policy if exists "read own row"   on public.app_state;
drop policy if exists "insert own row" on public.app_state;
drop policy if exists "update own row" on public.app_state;
drop policy if exists "delete own row" on public.app_state;

create policy "read own row"   on public.app_state for select to authenticated using ((select auth.uid()) = user_id);
create policy "insert own row" on public.app_state for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own row" on public.app_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own row" on public.app_state for delete to authenticated using ((select auth.uid()) = user_id);

-- Newer Supabase projects do not expose tables to the API automatically; signed-in users need an explicit grant.
-- People who are not signed in (the "anon" role) get nothing.
-- Start from nothing so only the four row operations below are allowed (no truncate, which would skip the row rules).
revoke all on table public.app_state from anon, authenticated;
grant select, insert, update, delete on table public.app_state to authenticated;
