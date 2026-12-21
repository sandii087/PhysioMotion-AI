-- Structured agent execution traces (Phase 7). Reviewed 2026-12-21.
-- LOCAL FILE ONLY: do not apply to hosted without reconciling hosted
-- migration history and explicit approval (per AGENTS.md). Hosted check on
-- 2026-12-21 confirmed this table does not exist yet (32 public tables).
-- Access is service-role only (no anon/authenticated grants, no policies);
-- RLS stays enabled so anon/authenticated access is denied by default
-- (expect the same informational "RLS enabled, no policy" advisor note as
-- public.webhook_events). Raw user ids and secrets are never stored:
-- user_id_hash is a truncated SHA-256 hex digest computed in app code.

create table if not exists public.agent_traces (
  id bigint generated always as identity primary key,
  trace_id uuid not null unique,
  user_id_hash text not null,
  user_intent text,
  selected_agent text not null,
  provider text check (provider in ('gemini', 'rival')),
  tool_calls jsonb not null default '[]'::jsonb,
  tool_results_summary jsonb not null default '[]'::jsonb,
  errors jsonb not null default '[]'::jsonb,
  latency_ms integer,
  final_response_preview_redacted text,
  evaluation jsonb,
  schema text not null default 'agentlens.trace/v1',
  created_at timestamptz not null default now()
);

create index if not exists agent_traces_user_created_idx
  on public.agent_traces (user_id_hash, created_at desc);

create index if not exists agent_traces_created_idx
  on public.agent_traces (created_at desc);

alter table public.agent_traces enable row level security;

-- No authenticated read policy: traces are operational/evaluation data and
-- stay service-role only. Learners never read raw traces through the API.
revoke all on public.agent_traces from anon, authenticated;
grant select, insert on public.agent_traces to service_role;
