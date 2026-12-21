-- Run in the Supabase SQL editor. Never put the service-role key in browser code.
create table if not exists public.game_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 70),
  description text not null check (char_length(description) between 10 and 500),
  category text not null,
  game_url text not null check (game_url like 'https://%'),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  category text not null,
  cover_url text,
  game_url text not null check (game_url like 'https://%'),
  creator_id uuid references auth.users(id) on delete set null,
  status text not null default 'published' check (status in ('draft','published','hidden')),
  created_at timestamptz not null default now()
);

alter table public.game_submissions enable row level security;
alter table public.games enable row level security;

drop policy if exists "Users can submit their own games" on public.game_submissions;
create policy "Users can submit their own games"
on public.game_submissions for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can view their own submissions" on public.game_submissions;
create policy "Users can view their own submissions"
on public.game_submissions for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "Anyone can view published games" on public.games;
create policy "Anyone can view published games"
on public.games for select to anon, authenticated
using (status = 'published');

create index if not exists game_submissions_status_created_idx on public.game_submissions(status, created_at);
create index if not exists games_status_created_idx on public.games(status, created_at desc);
