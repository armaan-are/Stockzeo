-- Server-only shared provider cache. The application writes through the
-- service-role client so authenticated browsers cannot manufacture prices.

create table if not exists public.market_data_cache (
  cache_key text primary key,
  value jsonb,
  expires_at timestamptz not null default '-infinity',
  stale_until timestamptz not null default '-infinity',
  refreshing_until timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists market_data_cache_expires_idx
  on public.market_data_cache (expires_at);

create table if not exists public.market_price_candles (
  symbol text not null,
  interval text not null,
  captured_at timestamptz not null,
  open numeric(18,6) not null,
  high numeric(18,6) not null,
  low numeric(18,6) not null,
  close numeric(18,6) not null,
  volume numeric(20,4) not null default 0,
  created_at timestamptz not null default now(),
  primary key (symbol, interval, captured_at)
);

create index if not exists market_price_candles_lookup_idx
  on public.market_price_candles (symbol, interval, captured_at desc);

create table if not exists public.market_candle_coverage (
  symbol text not null,
  interval text not null,
  covered_from timestamptz not null,
  covered_to timestamptz not null,
  updated_at timestamptz not null default now(),
  primary key (symbol, interval)
);

alter table public.market_data_cache enable row level security;
alter table public.market_price_candles enable row level security;
alter table public.market_candle_coverage enable row level security;

revoke all on public.market_data_cache from anon, authenticated;
grant all on public.market_data_cache to service_role;
revoke all on public.market_price_candles from anon, authenticated;
grant all on public.market_price_candles to service_role;
revoke all on public.market_candle_coverage from anon, authenticated;
grant all on public.market_candle_coverage to service_role;

create or replace function public.claim_market_data_cache_refresh(
  p_cache_key text,
  p_lock_seconds integer default 15
)
returns boolean
language plpgsql
as $$
declare
  affected_rows integer;
begin
  insert into public.market_data_cache (
    cache_key,
    expires_at,
    refreshing_until,
    stale_until
  )
  values (
    p_cache_key,
    '-infinity',
    now() + make_interval(secs => greatest(p_lock_seconds, 1)),
    '-infinity'
  )
  on conflict (cache_key) do update
    set refreshing_until =
      now() + make_interval(secs => greatest(p_lock_seconds, 1))
    where public.market_data_cache.expires_at <= now()
      and coalesce(public.market_data_cache.refreshing_until, '-infinity') <= now();

  get diagnostics affected_rows = row_count;
  return affected_rows > 0;
end;
$$;

revoke execute on function public.claim_market_data_cache_refresh(text, integer)
  from public, anon, authenticated;
grant execute on function public.claim_market_data_cache_refresh(text, integer)
  to service_role;

create or replace function public.record_market_candle_coverage(
  p_symbol text,
  p_interval text,
  p_covered_from timestamptz,
  p_covered_to timestamptz
)
returns void
language plpgsql
as $$
begin
  insert into public.market_candle_coverage (
    symbol,
    interval,
    covered_from,
    covered_to
  )
  values (p_symbol, p_interval, p_covered_from, p_covered_to)
  on conflict (symbol, interval) do update
    set covered_from = least(public.market_candle_coverage.covered_from, excluded.covered_from),
        covered_to = greatest(public.market_candle_coverage.covered_to, excluded.covered_to),
        updated_at = now();
end;
$$;

revoke execute on function public.record_market_candle_coverage(text, text, timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.record_market_candle_coverage(text, text, timestamptz, timestamptz)
  to service_role;
