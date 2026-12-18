-- Durable AI usage tracking for plan-aware quotas.
-- Corrected before hosted application (reviewed against live schema history).
-- Inserts are service-role only; authenticated users may read only their own rows.

create table if not exists public.ai_usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('gemini', 'rival')),
  tier text not null default 'free' check (tier in ('free', 'premium', 'professional', 'institutional')),
  environment text not null default 'test' check (environment in ('test', 'live')),
  created_at timestamptz not null default now()
);

create index if not exists ai_usage_events_user_created_idx
  on public.ai_usage_events (user_id, created_at desc);

alter table public.ai_usage_events enable row level security;

create policy "users read own ai usage"
on public.ai_usage_events for select to authenticated
using ((select auth.uid()) = user_id);

-- Atomic quota check + record: inserts one event and returns the count for the window.
-- Called by server-side service role only.
create or replace function public.record_ai_usage_and_count(
  p_user_id uuid,
  p_provider text,
  p_tier text,
  p_window_seconds integer default 86400,
  p_environment text default 'test'
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if p_provider not in ('gemini', 'rival') then
    raise exception 'invalid provider';
  end if;
  if p_tier not in ('free', 'premium', 'professional', 'institutional') then
    raise exception 'invalid tier';
  end if;
  if p_environment not in ('test', 'live') then
    raise exception 'invalid environment';
  end if;

  insert into public.ai_usage_events (user_id, provider, tier, environment)
  values (p_user_id, p_provider, p_tier, p_environment);

  select count(*)::integer into v_count
  from public.ai_usage_events
  where user_id = p_user_id
    and created_at >= now() - make_interval(secs => greatest(p_window_seconds, 1));

  return v_count;
end;
$$;

revoke all on function public.record_ai_usage_and_count(uuid, text, text, integer, text) from public, anon, authenticated;
grant execute on function public.record_ai_usage_and_count(uuid, text, text, integer, text) to service_role;

revoke all on public.ai_usage_events from anon, authenticated;
grant select on public.ai_usage_events to authenticated;
grant select, insert on public.ai_usage_events to service_role;
