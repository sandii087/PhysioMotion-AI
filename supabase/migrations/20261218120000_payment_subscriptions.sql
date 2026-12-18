-- Razorpay subscription, transaction and webhook event records.
-- Live and test data are kept separate via the environment column on
-- public.payment_plans and by never using live credentials with test
-- plan IDs.

create table public.payment_plans (
  id text primary key,
  plan_name text not null check (char_length(plan_name) between 1 and 120),
  tier text not null check (tier in ('free', 'premium', 'professional', 'institutional')),
  amount_usd numeric not null check (amount_usd >= 0),
  interval_months integer not null check (interval_months > 0),
  currency text not null default 'USD' check (currency = 'USD'),
  environment text not null default 'test' check (environment in ('test', 'live')),
  source text not null default 'razorpay' check (source in ('razorpay', 'manual')),
  created_at timestamptz not null default now()
);

alter table public.payment_plans enable row level security;

create table public.user_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  razorpay_subscription_id text unique,
  plan_id text,
  status text not null default 'active' check (status in ('active', 'cancelled', 'expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_subscriptions enable row level security;

create table public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  razorpay_payment_id text unique,
  razorpay_subscription_id text,
  amount_usd numeric not null check (amount_usd >= 0),
  currency text not null default 'USD' check (currency = 'USD'),
  status text not null default 'authorized' check (status in ('authorized', 'captured', 'failed', 'refunded', 'disputed')),
  event text not null check (event in ('subscription.created', 'subscription.active', 'subscription.cancelled', 'subscription.expired', 'payment.captured', 'payment.failed', 'payment.refunded', 'payment.dispute.created', 'payment.dispute.closed', 'chargeback.created')),
  created_at timestamptz not null default now()
);

alter table public.payment_transactions enable row level security;

create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider_event_id text unique,
  event_name text not null,
  payload jsonb not null,
  received_at timestamptz not null default now()
);

-- Public plan registry (these are configuration records, not secrets).
create policy "public read payment plans" on public.payment_plans for select to anon using (true);
create policy "authenticated read payment plans" on public.payment_plans for select to authenticated using (true);

-- Users can read only their own subscription row.
create policy "users read own subscription"
on public.user_subscriptions for select to authenticated
using ((select auth.uid()) = user_id);

-- Webhook/event/transaction access is service-role only (RLS denies client access).

-- Register the six Razpay plan IDs confirmed in Test Mode with their
-- owner-confirmed USD prices and 1-month/12-month intervals.
insert into public.payment_plans (id, plan_name, tier, amount_usd, interval_months, environment)
values
  ('plan_UDRVcegfiBaSbW', 'Premium Monthly', 'premium', 9.99, 1, 'test'),
  ('plan_UDRaxcZtqtaKUF', 'Premium Annual', 'premium', 99, 12, 'test'),
  ('plan_UDRbmYRN8f9Obj', 'Professional Monthly', 'professional', 19.99, 1, 'test'),
  ('plan_UDRcOTs5BsHBZc', 'Professional Annual', 'professional', 199, 12, 'test'),
  ('plan_UDRdDbZFbAjrtn', 'Institutional Monthly', 'institutional', 99, 1, 'test'),
  ('plan_UDRdpWrqfPXcZ0', 'Institutional Annual', 'institutional', 999, 12, 'test')
on conflict (id) do nothing;

-- service_role bypasses RLS; grant access for webhook/processing writes.
grant select, insert, update, delete on public.user_subscriptions to service_role;
grant select, insert, update, delete on public.payment_transactions to service_role;
grant select, insert, update, delete on public.webhook_events to service_role;
grant select on public.payment_plans to service_role;

alter table public.webhook_events enable row level security;
