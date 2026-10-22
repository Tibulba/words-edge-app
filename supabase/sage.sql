-- S.A.G.E., the dictionary that learns. Run once in the Supabase SQL editor.
--
-- sage_stands   one row per time a player stood by a word for a card:
--               the prompt (the card's category id), its label, the word,
--               and an anonymous device id. Anyone may insert; nobody may read
--               rows back except through the views below.
-- sage_review   Tiberiu's decisions, one per (prompt, word): approved / rejected.
-- sage_tally    the review screen: every pair with the number of different
--               devices and of stands behind it, and its status.
-- sage_accepted what the game fetches at start-up: approved by hand, or
--               ENOUGH (15) different devices, not rejected and not flagged.

create table if not exists public.sage_stands (
    id          bigint generated always as identity primary key,
    prompt      text not null,
    label       text,
    word        text not null,
    device      text not null,
    flagged     boolean not null default false,   -- on the game flagged list: never auto-accepted
    created_at  timestamptz not null default now()
);
create index if not exists sage_stands_pair on public.sage_stands (prompt, word);

create table if not exists public.sage_review (
    prompt      text not null,
    word        text not null,
    status      text not null check (status in ('approved', 'rejected', 'pending')),
    decided_at  timestamptz not null default now(),
    primary key (prompt, word)
);

create or replace view public.sage_tally with (security_invoker = true) as
select s.prompt,
       max(s.label)                 as label,
       s.word,
       count(distinct s.device)     as devices,
       count(*)                     as stands,
       bool_or(s.flagged)           as flagged,
       min(s.created_at)            as first_seen,
       max(s.created_at)            as last_seen,
       coalesce(r.status, 'pending') as status
from public.sage_stands s
left join public.sage_review r on r.prompt = s.prompt and r.word = s.word
group by s.prompt, s.word, r.status;

create or replace view public.sage_accepted as
select prompt, word
from public.sage_tally
where status = 'approved'
   or (status = 'pending' and devices >= 15 and not flagged);

-- Row security: the anon key may add a stand and read the two views; only
-- the admin (set the email below) may read the raw stands or write reviews.
alter table public.sage_stands enable row level security;
alter table public.sage_review enable row level security;

create policy "anyone may stand" on public.sage_stands
    for insert to anon, authenticated with check (true);

create policy "admin reads stands" on public.sage_stands
    for select to authenticated
    using (auth.jwt() ->> 'email' = 'tiberiu.capsali@gmail.com');

create policy "admin reviews" on public.sage_review
    for all to authenticated
    using (auth.jwt() ->> 'email' = 'tiberiu.capsali@gmail.com')
    with check (auth.jwt() ->> 'email' = 'tiberiu.capsali@gmail.com');

-- sage_tally runs with the reader's rights (security_invoker), so the row rules on
-- sage_stands apply to it: only the admin sees the tally. sage_accepted runs with
-- the owner's rights on purpose, so every player can fetch the accepted words.
grant select on public.sage_accepted to anon, authenticated;
grant select on public.sage_tally to authenticated;
grant insert on public.sage_stands to anon, authenticated;
grant all on public.sage_review to authenticated;
