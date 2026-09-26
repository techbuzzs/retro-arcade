-- Temporary games never become permanent history unless explicitly published.
alter table public.arcade_limits add column touched_at timestamptz not null default now();
create index arcade_limits_expiry on public.arcade_limits(touched_at);
create or replace function public.arcade_rate_limit(p_key text, p_max integer, p_window integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare current_bucket bigint := floor(extract(epoch from now()) / p_window); total integer;
begin
  insert into public.arcade_limits(key,bucket,hits) values(p_key,current_bucket,1)
  on conflict (key) do update set bucket=current_bucket, touched_at=now(),
    hits=case when arcade_limits.bucket=current_bucket then arcade_limits.hits+1 else 1 end
  returning hits into total;
  return total <= p_max;
end $$;
create extension if not exists pg_cron;
select cron.schedule('arcade-expiry', '17 * * * *', $job$
  delete from public.arcade_runs where not published and expires_at < now();
  delete from public.arcade_rooms where expires_at < now();
  delete from public.arcade_limits where touched_at < now() - interval '2 days';
$job$);
