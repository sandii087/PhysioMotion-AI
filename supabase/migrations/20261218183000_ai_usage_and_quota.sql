-- Durable AI usage tracking for plan-aware quotas.
-- Additive only. Does not modify existing tables.

create table if not exists public.ai_usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('gemini', 'rival')),
  tier text not null default 'free' check (tier in ('free', 'premium', 'professional', 'institutional')),
  created_at timestamptz not null default now()
);

create index if not exists ai_usage_events_user_created_idx
  on public.ai_usage_events (user_id, created_at desc);

alter table public.ai_usage_events enable row level security;

create policy "users read own ai usage"
on public.ai_usage_events for select to authenticated
using ((select auth.uid()) = user_id);

-- Inserts are performed by server-side service role only (no client insert policy).
grant select on public.ai_usage_events to authenticated;
grant select, insert on public.ai_usage_events to service_role;
