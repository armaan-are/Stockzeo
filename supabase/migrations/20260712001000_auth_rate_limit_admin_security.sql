-- Close reset-token races, bound rate-limit retention, and authorize admins
-- only by immutable Supabase Auth user id.

create index if not exists api_rate_limits_reset_idx
  on public.api_rate_limits (reset_at);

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
  if p_limit <= 0 or p_window_ms <= 0 or p_key is null or length(p_key) > 512 then
    raise exception 'Invalid rate-limit request.';
  end if;

  -- Amortized cleanup keeps IP/user-derived bucket keys from being retained
  -- indefinitely without adding a delete scan to every request.
  if mod(hashtextextended(p_key, 0), 100) = 0 then
    delete from public.api_rate_limits
    where reset_at < v_now - interval '24 hours';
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
    on conflict (bucket_key) do update set
      request_count = 1,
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

alter table public.password_reset_requests
  add column if not exists reservation_id uuid,
  add column if not exists reserved_at timestamptz,
  add column if not exists reservation_expires_at timestamptz;

create index if not exists password_reset_requests_reservation_expiry_idx
  on public.password_reset_requests (reservation_expires_at)
  where consumed_at is null;

create or replace function public.verify_password_reset_request(
  p_email_hash text,
  p_token_hash text
) returns table(id int8, expires_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  update public.password_reset_requests r set
    verified_at = coalesce(r.verified_at, now())
  where r.email_hash = p_email_hash
    and r.token_hash = p_token_hash
    and r.consumed_at is null
    and r.expires_at > now()
  returning r.id, r.expires_at;
end;
$$;

revoke all on function public.verify_password_reset_request(text, text)
  from public, anon, authenticated;
grant execute on function public.verify_password_reset_request(text, text)
  to service_role;

create or replace function public.reserve_password_reset_request(
  p_email_hash text,
  p_token_hash text,
  p_reservation_id uuid,
  p_reservation_seconds integer default 300
) returns table(id int8, expires_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_reservation_id is null
    or p_reservation_seconds < 30
    or p_reservation_seconds > 600 then
    raise exception 'Invalid password reset reservation.';
  end if;

  return query
  update public.password_reset_requests r set
    verified_at = coalesce(r.verified_at, now()),
    reservation_id = p_reservation_id,
    reserved_at = now(),
    reservation_expires_at = now() + (p_reservation_seconds * interval '1 second')
  where r.email_hash = p_email_hash
    and r.token_hash = p_token_hash
    and r.consumed_at is null
    and r.expires_at > now()
    and (r.reservation_expires_at is null or r.reservation_expires_at <= now())
  returning r.id, r.expires_at;
end;
$$;

revoke all on function public.reserve_password_reset_request(text, text, uuid, integer)
  from public, anon, authenticated;
grant execute on function public.reserve_password_reset_request(text, text, uuid, integer)
  to service_role;

create or replace function public.consume_password_reset_request(
  p_request_id int8,
  p_reservation_id uuid
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_consumed boolean;
begin
  update public.password_reset_requests set
    consumed_at = now(),
    reservation_expires_at = null
  where id = p_request_id
    and reservation_id = p_reservation_id
    and consumed_at is null
    and reservation_expires_at > now();
  v_consumed := found;
  return v_consumed;
end;
$$;

revoke all on function public.consume_password_reset_request(int8, uuid)
  from public, anon, authenticated;
grant execute on function public.consume_password_reset_request(int8, uuid)
  to service_role;

create or replace function public.release_password_reset_reservation(
  p_request_id int8,
  p_reservation_id uuid
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_released boolean;
begin
  update public.password_reset_requests set
    reservation_id = null,
    reserved_at = null,
    reservation_expires_at = null
  where id = p_request_id
    and reservation_id = p_reservation_id
    and consumed_at is null;
  v_released := found;
  return v_released;
end;
$$;

revoke all on function public.release_password_reset_reservation(int8, uuid)
  from public, anon, authenticated;
grant execute on function public.release_password_reset_reservation(int8, uuid)
  to service_role;

-- Backfill legacy email-provisioned roles when the Auth identity already
-- exists, discard unresolved email-only roles, then enforce the immutable id.
delete from public.admin_roles legacy
where legacy.user_id is null
  and exists (
    select 1
    from auth.users au
    join public.admin_roles bound_role on bound_role.user_id = au.id
    where lower(au.email) = lower(legacy.email)
  );

update public.admin_roles ar set
  user_id = au.id
from auth.users au
where ar.user_id is null
  and ar.email is not null
  and lower(ar.email) = lower(au.email);

delete from public.admin_roles where user_id is null;

alter table public.admin_roles
  alter column user_id set not null;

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
      and ar.user_id = (select auth.uid())
  );
$$;

revoke execute on function private.is_stockzeo_admin() from public, anon;
grant execute on function private.is_stockzeo_admin() to authenticated, service_role;

drop policy if exists "admins read admin roles" on public.admin_roles;
create policy "admins read admin roles"
  on public.admin_roles for select to authenticated
  using (user_id = (select auth.uid()) or private.is_stockzeo_admin());
