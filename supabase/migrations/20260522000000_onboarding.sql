alter table public.users
  add column if not exists has_completed_onboarding boolean not null default false,
  add column if not exists onboarding_completed_at timestamptz;
