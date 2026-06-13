create schema if not exists private;

revoke all on schema private from public;
revoke all on schema private from anon;
revoke all on schema private from authenticated;
grant usage on schema private to authenticated, service_role;

create or replace function private.is_stockzeo_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_roles ar
    where ar.role = 'admin'
      and (ar.user_id = (select auth.uid()) or ar.email = (select auth.email()))
  );
$$;

revoke execute on function private.is_stockzeo_admin() from public, anon;
grant execute on function private.is_stockzeo_admin() to authenticated, service_role;

alter function public.set_updated_at() set search_path = public;
alter function public.claim_market_data_cache_refresh(text, integer) set search_path = public;
alter function public.record_market_candle_coverage(text, text, timestamptz, timestamptz) set search_path = public;

drop policy if exists "users manage own profile" on public.users;
drop policy if exists "admins read all profiles" on public.users;
create policy "users read own or admin profiles"
  on public.users for select to authenticated
  using (auth_user_id = (select auth.uid()) or private.is_stockzeo_admin());
create policy "users insert own profile"
  on public.users for insert to authenticated
  with check (auth_user_id = (select auth.uid()));
create policy "users update own profile"
  on public.users for update to authenticated
  using (auth_user_id = (select auth.uid()))
  with check (auth_user_id = (select auth.uid()));
create policy "users delete own profile"
  on public.users for delete to authenticated
  using (auth_user_id = (select auth.uid()));

drop policy if exists "Users can manage own portfolio" on public.portfolios;
drop policy if exists "Users manage own portfolios" on public.portfolios;
drop policy if exists "users manage own portfolios" on public.portfolios;
drop policy if exists "admins read all portfolios" on public.portfolios;
create policy "users read own or admin portfolios"
  on public.portfolios for select to authenticated
  using (user_id = (select auth.uid()) or private.is_stockzeo_admin());
create policy "users insert own portfolios"
  on public.portfolios for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "users update own portfolios"
  on public.portfolios for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "users delete own portfolios"
  on public.portfolios for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users manage own portfolio history" on public.portfolio_history;
drop policy if exists "users manage own portfolio history" on public.portfolio_history;
create policy "users read own portfolio history"
  on public.portfolio_history for select to authenticated
  using (user_id = (select auth.uid()));
create policy "users insert own portfolio history"
  on public.portfolio_history for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "users update own portfolio history"
  on public.portfolio_history for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "users delete own portfolio history"
  on public.portfolio_history for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users can manage own holdings" on public.holdings;
drop policy if exists "Users manage own holdings" on public.holdings;
drop policy if exists "users manage own holdings" on public.holdings;
drop policy if exists "admins read all holdings" on public.holdings;
create policy "users read own or admin holdings"
  on public.holdings for select to authenticated
  using (user_id = (select auth.uid()) or private.is_stockzeo_admin());
create policy "users insert own holdings"
  on public.holdings for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "users update own holdings"
  on public.holdings for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "users delete own holdings"
  on public.holdings for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users can manage own trades" on public.trades;
drop policy if exists "Users manage own trades" on public.trades;
drop policy if exists "users manage own trades" on public.trades;
drop policy if exists "accepted friends can read trade activity" on public.trades;
drop policy if exists "admins read all trades" on public.trades;
create policy "users friends or admins read trades"
  on public.trades for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_stockzeo_admin()
    or exists (
      select 1
      from public.friendships f
      where f.status = 'accepted'
        and (
          (f.requester_id = (select auth.uid()) and f.addressee_id = trades.user_id)
          or (f.addressee_id = (select auth.uid()) and f.requester_id = trades.user_id)
        )
    )
  );
create policy "users insert own trades"
  on public.trades for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "users update own trades"
  on public.trades for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "users delete own trades"
  on public.trades for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Authenticated users read achievements" on public.achievements;
drop policy if exists "authenticated users read achievements" on public.achievements;
drop policy if exists "admins manage achievements" on public.achievements;
create policy "authenticated users read achievements"
  on public.achievements for select to authenticated
  using (true);
create policy "admins insert achievements"
  on public.achievements for insert to authenticated
  with check (private.is_stockzeo_admin());
create policy "admins update achievements"
  on public.achievements for update to authenticated
  using (private.is_stockzeo_admin())
  with check (private.is_stockzeo_admin());
create policy "admins delete achievements"
  on public.achievements for delete to authenticated
  using (private.is_stockzeo_admin());

drop policy if exists "Users manage own achievement unlocks" on public.user_achievements;
drop policy if exists "users read own achievements" on public.user_achievements;
create policy "users read own achievements"
  on public.user_achievements for select to authenticated
  using (user_id = (select auth.uid()));
create policy "users insert own achievements"
  on public.user_achievements for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "users update own achievements"
  on public.user_achievements for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "users delete own achievements"
  on public.user_achievements for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "admins read admin roles" on public.admin_roles;
create policy "admins read admin roles"
  on public.admin_roles for select to authenticated
  using (
    user_id = (select auth.uid())
    or email = (select auth.email())
    or private.is_stockzeo_admin()
  );

drop policy if exists "admins read audit log" on public.admin_audit_log;
drop policy if exists "admins create audit log" on public.admin_audit_log;
create policy "admins read audit log"
  on public.admin_audit_log for select to authenticated
  using (private.is_stockzeo_admin());
create policy "admins create audit log"
  on public.admin_audit_log for insert to authenticated
  with check (private.is_stockzeo_admin());

drop policy if exists "admins read all challenge accounts" on public.challenge_accounts;
create policy "admins read all challenge accounts"
  on public.challenge_accounts for select to authenticated
  using (private.is_stockzeo_admin());

drop policy if exists "admins read all challenge holdings" on public.challenge_holdings;
create policy "admins read all challenge holdings"
  on public.challenge_holdings for select to authenticated
  using (private.is_stockzeo_admin());

drop policy if exists "admins read all challenge trades" on public.challenge_trades;
create policy "admins read all challenge trades"
  on public.challenge_trades for select to authenticated
  using (private.is_stockzeo_admin());

drop policy if exists "admins manage challenge definitions" on public.challenge_definitions;
create policy "admins manage challenge definitions"
  on public.challenge_definitions for all to authenticated
  using (private.is_stockzeo_admin())
  with check (private.is_stockzeo_admin());

drop function if exists public.is_stockzeo_admin();
