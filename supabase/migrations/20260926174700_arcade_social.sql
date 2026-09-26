-- All writes go through the authenticated arcade Edge Function. Browser roles
-- have no table access, including for unpublished results and hidden mines.
create table public.arcade_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Player' check (length(display_name) between 1 and 24),
  country text check (country ~ '^[A-Z]{2}$'),
  auto_snake boolean not null default true,
  auto_mines boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.arcade_runs (
  id uuid primary key default gen_random_uuid(),
  owner text not null,
  user_id uuid references auth.users(id) on delete cascade,
  game text not null check (game in ('snake','mines')),
  seed bigint not null,
  state jsonb not null default '{}',
  version integer not null default 0,
  room_id uuid,
  started_at timestamptz,
  finished_at timestamptz,
  expires_at timestamptz not null default now() + interval '24 hours',
  score integer check (score between 0 and 321),
  elapsed_ms integer check (elapsed_ms between 0 and 86400000),
  won boolean not null default false,
  published boolean not null default false,
  country text check (country ~ '^[A-Z]{2}$'),
  check (not published or (user_id is not null and finished_at is not null))
);
create table public.arcade_rooms (
  id uuid primary key default gen_random_uuid(),
  seed bigint not null,
  players jsonb not null,
  version integer not null default 0,
  started_at timestamptz,
  expires_at timestamptz not null default now() + interval '2 hours'
);
create table public.arcade_limits (
  key text primary key,
  bucket bigint not null,
  hits integer not null
);
alter table public.arcade_profiles enable row level security;
alter table public.arcade_runs enable row level security;
alter table public.arcade_rooms enable row level security;
alter table public.arcade_limits enable row level security;
revoke all on public.arcade_profiles, public.arcade_runs, public.arcade_rooms, public.arcade_limits from public, anon, authenticated;
grant all on public.arcade_profiles, public.arcade_runs, public.arcade_rooms, public.arcade_limits to service_role;
create index arcade_runs_history on public.arcade_runs(user_id, finished_at desc) where published;
create index arcade_runs_ranking on public.arcade_runs(game, finished_at, user_id) where published;
create index arcade_runs_room on public.arcade_runs(room_id);
create index arcade_runs_expiry on public.arcade_runs(expires_at) where not published;
create index arcade_rooms_expiry on public.arcade_rooms(expires_at);

create function public.arcade_rate_limit(p_key text, p_max integer, p_window integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare current_bucket bigint := floor(extract(epoch from now()) / p_window); total integer;
begin
  insert into public.arcade_limits(key,bucket,hits) values(p_key,current_bucket,1)
  on conflict (key) do update set bucket=current_bucket,
    hits=case when arcade_limits.bucket=current_bucket then arcade_limits.hits+1 else 1 end
  returning hits into total;
  return total <= p_max;
end $$;

create function public.arcade_leaderboard(p_game text, p_since timestamptz, p_country text default null)
returns table(rank bigint, user_id uuid, display_name text, country text, score integer, elapsed_ms integer, finished_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  with personal as (
    select distinct on (r.user_id) r.user_id, r.country, r.score, r.elapsed_ms, r.finished_at
    from public.arcade_runs r
    where r.published and r.game=p_game and r.finished_at>=p_since
      and (p_country is null or r.country=p_country)
      and (p_game='snake' or r.won)
    order by r.user_id, case when p_game='snake' then -r.score else r.elapsed_ms end,
      r.elapsed_ms, r.finished_at, r.id
  )
  select rank() over (order by case when p_game='snake' then -b.score else b.elapsed_ms end, b.elapsed_ms),
    b.user_id, p.display_name, b.country, b.score, b.elapsed_ms, b.finished_at
  from personal b join public.arcade_profiles p on p.user_id=b.user_id
  order by case when p_game='snake' then -b.score else b.elapsed_ms end, b.elapsed_ms, b.finished_at, b.user_id
  limit 100;
$$;
revoke all on function public.arcade_rate_limit(text,integer,integer), public.arcade_leaderboard(text,timestamptz,text) from public,anon,authenticated;
grant execute on function public.arcade_rate_limit(text,integer,integer), public.arcade_leaderboard(text,timestamptz,text) to service_role;
