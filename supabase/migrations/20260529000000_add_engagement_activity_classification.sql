alter table if exists public.engagement_activity
  add column if not exists "type" text,
  add column if not exists category text;
