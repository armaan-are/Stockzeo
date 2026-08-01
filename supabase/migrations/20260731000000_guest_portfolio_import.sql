-- One-time, server-verified import of a browser-local guest portfolio.
-- Guest state is signed by the application server; this function remains
-- service-role-only and will import only into an untouched starter portfolio.

create table if not exists public.guest_portfolio_imports (
  user_id uuid primary key references auth.users(id) on delete cascade,
  guest_id uuid unique not null,
  state_hash text not null check (state_hash ~ '^[0-9a-f]{64}$'),
  imported_at timestamptz not null default now()
);

alter table public.guest_portfolio_imports enable row level security;
revoke all on table public.guest_portfolio_imports from public, anon, authenticated;
grant select, insert on table public.guest_portfolio_imports to service_role;

create or replace function public.import_guest_portfolio(
  p_user_id uuid,
  p_guest_id uuid,
  p_state_hash text,
  p_cash_balance numeric,
  p_realized_gain_loss numeric,
  p_holdings jsonb,
  p_trades jsonb,
  p_history jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_portfolio public.portfolios%rowtype;
  v_existing public.guest_portfolio_imports%rowtype;
  v_holding_count int;
  v_trade_count int;
  v_history_count int;
  v_invested numeric(14,2);
  v_unrealized numeric(14,2);
begin
  if p_user_id is null
    or p_guest_id is null
    or p_state_hash !~ '^[0-9a-f]{64}$'
    or p_cash_balance < 0
    or p_cash_balance > 2000000
    or p_realized_gain_loss < -2000000
    or p_realized_gain_loss > 2000000
    or jsonb_typeof(p_holdings) <> 'array'
    or jsonb_array_length(p_holdings) > 50
    or jsonb_typeof(p_trades) <> 'array'
    or jsonb_array_length(p_trades) > 100
    or jsonb_typeof(p_history) <> 'array'
    or jsonb_array_length(p_history) > 366 then
    raise exception 'Invalid guest portfolio import.';
  end if;

  select * into v_existing
  from public.guest_portfolio_imports
  where user_id = p_user_id or guest_id = p_guest_id
  for update;

  if found then
    if v_existing.user_id = p_user_id
      and v_existing.guest_id = p_guest_id
      and v_existing.state_hash = p_state_hash then
      return jsonb_build_object('replayed', true);
    end if;

    raise exception 'This guest portfolio or account was already imported.';
  end if;

  perform public.initialize_portfolio_account(p_user_id, 1000);

  select * into v_portfolio
  from public.portfolios
  where user_id = p_user_id
  for update;

  if not found
    or coalesce(v_portfolio.starting_balance, 1000) <> 1000
    or coalesce(v_portfolio.cash_balance, 1000) <> 1000
    or coalesce(v_portfolio.net_contributions, 0) <> 0
    or exists (select 1 from public.holdings where user_id = p_user_id)
    or exists (select 1 from public.trades where user_id = p_user_id) then
    raise exception 'Guest portfolios can only be imported into an untouched starter account.';
  end if;

  insert into public.holdings (
    user_id, symbol, company_name, quantity, average_cost,
    current_price, daily_change_percent
  )
  select
    p_user_id,
    upper(h.symbol),
    left(coalesce(nullif(h.company_name, ''), upper(h.symbol)), 120),
    round(h.quantity, 6),
    round(h.average_cost, 4),
    round(h.current_price, 4),
    round(h.daily_change_percent, 4)
  from jsonb_to_recordset(p_holdings) as h(
    symbol text,
    company_name text,
    quantity numeric,
    average_cost numeric,
    current_price numeric,
    daily_change_percent numeric
  )
  where h.symbol ~ '^[A-Za-z][A-Za-z0-9.-]{0,9}$'
    and h.quantity > 0 and h.quantity <= 1000000
    and h.average_cost > 0 and h.average_cost <= 1000000
    and h.current_price > 0 and h.current_price <= 1000000
    and h.daily_change_percent between -1000 and 1000;

  get diagnostics v_holding_count = row_count;
  if v_holding_count <> jsonb_array_length(p_holdings) then
    raise exception 'Guest holdings failed validation.';
  end if;

  insert into public.trades (
    user_id, symbol, side, quantity, price, total_amount,
    client_order_id, request_fingerprint, created_at
  )
  select
    p_user_id,
    upper(t.symbol),
    t.side,
    round(t.quantity, 6),
    round(t.price, 4),
    round(t.total_amount, 2),
    left(t.client_order_id, 128),
    p_state_hash,
    t.created_at
  from jsonb_to_recordset(p_trades) as t(
    client_order_id text,
    created_at timestamptz,
    price numeric,
    quantity numeric,
    side text,
    symbol text,
    total_amount numeric
  )
  where t.symbol ~ '^[A-Za-z][A-Za-z0-9.-]{0,9}$'
    and t.side in ('buy', 'sell')
    and t.client_order_id ~ '^[A-Za-z0-9._:-]{8,128}$'
    and t.quantity > 0 and t.quantity <= 1000000
    and t.price > 0 and t.price <= 1000000
    and t.total_amount > 0 and t.total_amount <= 1000000
    and t.created_at <= now() + interval '5 minutes';

  get diagnostics v_trade_count = row_count;
  if v_trade_count <> jsonb_array_length(p_trades) then
    raise exception 'Guest trades failed validation.';
  end if;

  select
    round(coalesce(sum(quantity * current_price), 0), 2),
    round(coalesce(sum((current_price - average_cost) * quantity), 0), 2)
  into v_invested, v_unrealized
  from public.holdings
  where user_id = p_user_id;

  update public.portfolios set
    cash_balance = round(p_cash_balance, 2),
    daily_change_amount = 0,
    daily_change_percent = 0,
    realized_gain_loss = round(p_realized_gain_loss, 2),
    total_value = v_invested,
    unrealized_gain_loss = v_unrealized,
    updated_at = now()
  where user_id = p_user_id;

  delete from public.portfolio_history where user_id = p_user_id;
  insert into public.portfolio_history (
    user_id, recorded_on, cash_balance, total_value, net_contributions
  )
  select
    p_user_id,
    h.recorded_on,
    round(h.cash_balance, 2),
    round(greatest(h.total_value - h.cash_balance, 0), 2),
    0
  from jsonb_to_recordset(p_history) as h(
    cash_balance numeric,
    recorded_on date,
    total_value numeric
  )
  where h.recorded_on <= current_date
    and h.cash_balance between 0 and 2000000
    and h.total_value between h.cash_balance and 4000000;

  get diagnostics v_history_count = row_count;
  if v_history_count <> jsonb_array_length(p_history) then
    raise exception 'Guest portfolio history failed validation.';
  end if;

  if v_history_count = 0 then
    insert into public.portfolio_history (
      user_id, recorded_on, cash_balance, total_value, net_contributions
    ) values (
      p_user_id, current_date, round(p_cash_balance, 2), v_invested, 0
    );
    v_history_count := 1;
  end if;

  insert into public.guest_portfolio_imports (user_id, guest_id, state_hash)
  values (p_user_id, p_guest_id, p_state_hash);

  return jsonb_build_object(
    'replayed', false,
    'holding_count', v_holding_count,
    'history_count', v_history_count,
    'trade_count', v_trade_count
  );
end;
$$;

revoke all on function public.import_guest_portfolio(
  uuid, uuid, text, numeric, numeric, jsonb, jsonb, jsonb
) from public, anon, authenticated;
grant execute on function public.import_guest_portfolio(
  uuid, uuid, text, numeric, numeric, jsonb, jsonb, jsonb
) to service_role;
