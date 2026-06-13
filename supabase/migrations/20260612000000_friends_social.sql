drop view if exists public.friend_profiles;

create view public.friend_profiles
with (security_barrier = true) as
select
  auth_user_id,
  email,
  "First Name",
  "Last Name"
from public.users;

grant select on public.friend_profiles to authenticated;

drop policy if exists "accepted friends can read trade activity" on public.trades;

create policy "accepted friends can read trade activity"
on public.trades
for select
to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1
    from public.friendships f
    where f.status = 'accepted'
      and (
        (f.requester_id = auth.uid() and f.addressee_id = trades.user_id)
        or (f.addressee_id = auth.uid() and f.requester_id = trades.user_id)
      )
  )
);
