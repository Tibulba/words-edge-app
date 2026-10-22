-- The leaderboard. Run once in the Supabase SQL editor (before or after sage.sql).
create table if not exists public.scores (
  user_id uuid primary key references auth.users (id) on delete cascade,
  handle text not null default 'Player',
  best integer not null default 0,
  cleared integer not null default 0,
  played_at timestamptz not null default now()
);
alter table public.scores enable row level security;
create policy "anyone reads the board" on public.scores for select using (true);
create policy "players write their own row" on public.scores for insert with check (auth.uid() = user_id);
create policy "players update their own row" on public.scores for update using (auth.uid() = user_id);
