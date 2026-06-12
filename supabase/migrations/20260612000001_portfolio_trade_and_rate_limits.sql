create table if not exists public.api_rate_limits (
  bucket_key text primary key,
  request_count integer not null default 1,
  reset_at timestamptz not null
);

alter table public.api_rate_limits enable row level security;

create or replace function public.check_api_rate_limit(
  p_key text,
  p_limit integer,
  p_window_ms bigint
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_reset_at timestamptz;
  v_count integer;
begin
  if p_limit <= 0 or p_window_ms <= 0 then
    return jsonb_build_object('limited', false, 'remaining', p_limit);
  end if;

  select request_count, reset_at
  into v_count, v_reset_at
  from public.api_rate_limits
  where bucket_key = p_key
  for update;

  if not found or v_reset_at <= v_now then
    v_reset_at := v_now + (p_window_ms * interval '1 millisecond');
    insert into public.api_rate_limits (bucket_key, request_count, reset_at)
    values (p_key, 1, v_reset_at)
    on conflict (bucket_key) do update
      set request_count = 1,
          reset_at = excluded.reset_at;

    return jsonb_build_object(
      'limited', false,
      'remaining', greatest(0, p_limit - 1),
      'reset_at', v_reset_at
    );
  end if;

  if v_count >= p_limit then
    return jsonb_build_object(
      'limited', true,
      'remaining', 0,
      'reset_at', v_reset_at
    );
  end if;

  update public.api_rate_limits
  set request_count = request_count + 1
  where bucket_key = p_key;

  return jsonb_build_object(
    'limited', false,
    'remaining', greatest(0, p_limit - v_count - 1),
    'reset_at', v_reset_at
  );
end;
$$;

revoke all on function public.check_api_rate_limit(text, integer, bigint)
  from public, anon, authenticated;
grant execute on function public.check_api_rate_limit(text, integer, bigint)
  to service_role;

create or replace function public.execute_portfolio_market_trade(
  p_user_id uuid,
  p_symbol text,
  p_company_name text,
  p_side text,
  p_quantity numeric,
  p_price numeric,
  p_total_amount numeric,
  p_daily_change_percent numeric
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_portfolio public.portfolios%rowtype;
  v_holding public.holdings%rowtype;
  v_cash numeric(14,2);
  v_realized numeric(14,2);
  v_realized_delta numeric(14,2);
  v_invested numeric(14,2);
  v_unrealized numeric(14,2);
  v_next_qty numeric(18,6);
  v_avg_cost numeric(14,4);
begin
  if p_side not in ('buy', 'sell') or p_quantity <= 0 or p_price <= 0 then
    raise exception 'Invalid market order.';
  end if;

  select * into v_portfolio
  from public.portfolios
  where user_id = p_user_id
  for update;

  if not found then
    raise exception 'Portfolio is unavailable.';
  end if;

  select * into v_holding
  from public.holdings
  where user_id = p_user_id and upper(symbol) = upper(p_symbol)
  limit 1
  for update;

  if p_side = 'buy' and v_portfolio.cash_balance < p_total_amount then
    raise exception 'Insufficient funds for this order.';
  elsif p_side = 'sell' and coalesce(v_holding.quantity, 0) < p_quantity then
    raise exception 'Insufficient share ownership for this sale.';
  end if;

  if p_side = 'buy' then
    v_next_qty := round(coalesce(v_holding.quantity, 0) + p_quantity, 6);
    v_avg_cost := round(
      case
        when coalesce(v_holding.quantity, 0) > 0 then
          (v_holding.quantity * v_holding.average_cost + p_quantity * p_price) / v_next_qty
        else p_price
      end,
      4
    );

    if v_holding.id is not null then
      update public.holdings set
        average_cost = v_avg_cost,
        company_name = coalesce(nullif(p_company_name, ''), company_name),
        current_price = p_price,
        daily_change_percent = p_daily_change_percent,
        quantity = v_next_qty,
        updated_at = now()
      where id = v_holding.id;
    else
      insert into public.holdings (
        user_id,
        symbol,
        company_name,
        quantity,
        average_cost,
        current_price,
        daily_change_percent
      ) values (
        p_user_id,
        upper(p_symbol),
        coalesce(nullif(p_company_name, ''), upper(p_symbol)),
        v_next_qty,
        v_avg_cost,
        p_price,
        p_daily_change_percent
      );
    end if;

    v_cash := round(v_portfolio.cash_balance - p_total_amount, 2);
    v_realized_delta := 0;
  else
    if v_holding.id is null then
      raise exception 'No holding exists for this symbol.';
    end if;

    v_realized_delta := round(
      (p_price - coalesce(v_holding.average_cost, p_price)) * p_quantity,
      2
    );
    v_next_qty := round(v_holding.quantity - p_quantity, 6);

    if v_next_qty <= 0 then
      delete from public.holdings where id = v_holding.id;
    else
      update public.holdings set
        current_price = p_price,
        daily_change_percent = p_daily_change_percent,
        quantity = v_next_qty,
        updated_at = now()
      where id = v_holding.id;
    end if;

    v_cash := round(v_portfolio.cash_balance + p_total_amount, 2);
  end if;

  v_realized := round(coalesce(v_portfolio.realized_gain_loss, 0) + v_realized_delta, 2);

  select
    round(coalesce(sum(quantity * current_price), 0), 2),
    round(coalesce(sum((current_price - average_cost) * quantity), 0), 2)
  into v_invested, v_unrealized
  from public.holdings
  where user_id = p_user_id;

  update public.portfolios set
    cash_balance = v_cash,
    realized_gain_loss = v_realized,
    total_value = v_invested,
    unrealized_gain_loss = v_unrealized,
    updated_at = now()
  where user_id = p_user_id;

  insert into public.trades (
    user_id,
    symbol,
    side,
    quantity,
    price,
    total_amount
  ) values (
    p_user_id,
    upper(p_symbol),
    p_side,
    p_quantity,
    p_price,
    p_total_amount
  );

  insert into public.portfolio_history (
    user_id,
    recorded_on,
    cash_balance,
    total_value
  ) values (
    p_user_id,
    current_date,
    v_cash,
    v_invested
  )
  on conflict (user_id, recorded_on) do update set
    cash_balance = excluded.cash_balance,
    total_value = excluded.total_value;

  return jsonb_build_object(
    'cash_balance', v_cash,
    'total_value', v_invested,
    'realized_gain_loss', v_realized,
    'unrealized_gain_loss', v_unrealized,
    'realized_delta', v_realized_delta
  );
end;
$$;

revoke all on function public.execute_portfolio_market_trade(
  uuid, text, text, text, numeric, numeric, numeric, numeric
) from public, anon, authenticated;
grant execute on function public.execute_portfolio_market_trade(
  uuid, text, text, text, numeric, numeric, numeric, numeric
) to service_role;
