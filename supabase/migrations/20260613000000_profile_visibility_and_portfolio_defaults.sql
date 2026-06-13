alter table public.portfolios
  alter column cash_balance set default 1000,
  alter column starting_balance set default 1000,
  alter column total_value set default 0;

drop policy if exists "Authenticated users can read users" on public.users;
drop policy if exists "Authenticated users can insert users" on public.users;
drop policy if exists "Users can manage own profile" on public.users;
drop policy if exists "Users manage own profile" on public.users;
drop policy if exists "users manage own profile" on public.users;

create policy "users manage own profile" on public.users
for all to authenticated
using (auth_user_id = (select auth.uid()))
with check (auth_user_id = (select auth.uid()));
