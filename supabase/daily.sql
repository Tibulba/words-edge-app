-- The Daily's board: one row a player a day (src/game/daily.js numbers the days).
-- Run once in the Supabase SQL editor, after scores.sql.
create table if not exists public.daily_scores (
  user_id uuid references auth.users (id) on delete cascade,
  day integer not null,
  handle text not null default 'Player',
  peak integer not null default 0,
  cleared integer not null default 0,
  played_at timestamptz not null default now(),
  primary key (user_id, day)
);
create index if not exists daily_scores_by_day on public.daily_scores (day, peak desc);
alter table public.daily_scores enable row level security;
create policy "anyone reads the daily board" on public.daily_scores for select using (true);
create policy "players write their own day" on public.daily_scores for insert with check (auth.uid() = user_id);
create policy "players update their own day" on public.daily_scores for update using (auth.uid() = user_id);
