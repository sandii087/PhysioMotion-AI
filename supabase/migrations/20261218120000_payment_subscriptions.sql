-- Razorpay subscription, transaction and webhook event records.
-- Corrected before hosted application (reviewed against live schema history).
-- Live and test data are kept separate via environment columns.
-- Real payments remain disabled by application config until authorized.

create table public.payment_plans (
  id text primary key,
  plan_name text not null check (char_length(plan_name) between 1 and 120),
  tier text not null check (tier in ('free', 'premium', 'professional', 'institutional')),
  amount_usd numeric(10,2) not null check (amount_usd >= 0),
  interval_months integer not null check (interval_months in (1, 12)),
  currency text not null default 'USD' check (currency = 'USD'),
  environment text not null default 'test' check (environment in ('test', 'live')),
  source text not null default 'razorpay' check (source in ('razorpay', 'manual')),
  created_at timestamptz not null default now()
);

alter table public.payment_plans enable row level security;

create table public.user_subscriptions (
  razorpay_subscription_id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id text not null references public.payment_plans (id),
  status text not null default 'pending' check (status in ('pending', 'active', 'cancelled', 'expired', 'halted')),
  environment text not null default 'test' check (environment in ('test', 'live')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_subscriptions_user_env_plan_unique unique (user_id, razorpay_subscription_id)
);

create index user_subscriptions_user_id_idx on public.user_subscriptions (user_id);
create index user_subscriptions_plan_id_idx on public.user_subscriptions (plan_id);
create index user_subscriptions_status_idx on public.user_subscriptions (status);

alter table public.user_subscriptions enable row level security;

create table public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  razorpay_payment_id text unique,
  razorpay_subscription_id text references public.user_subscriptions (razorpay_subscription_id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  plan_id text references public.payment_plans (id),
  amount_usd numeric(10,2) not null check (amount_usd >= 0),
  currency text not null default 'USD' check (currency = 'USD'),
  status text not null default 'pending' check (status in ('pending', 'authorized', 'captured', 'failed', 'refunded', 'disputed')),
  environment text not null default 'test' check (environment in ('test', 'live')),
  event text not null check (event in (
    'subscription.authenticated',
    'subscription.activated',
    'subscription.charged',
    'subscription.pending',
    'subscription.halted',
    'subscription.cancelled',
    'subscription.completed',
    'subscription.updated',
    'subscription.paused',
    'subscription.resumed',
    'payment.authorized',
    'payment.captured',
    'payment.failed',
    'payment.refunded',
    'payment.dispute.created',
    'payment.dispute.lost',
    'payment.dispute.won',
    'payment.dispute.closed'
  )),
  created_at timestamptz not null default now()
);

create index payment_transactions_subscription_idx on public.payment_transactions (razorpay_subscription_id);
create index payment_transactions_user_idx on public.payment_transactions (user_id);
create index payment_transactions_status_idx on public.payment_transactions (status);

alter table public.payment_transactions enable row level security;

create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider_event_id text not null unique,
  event_name text not null,
  environment text not null default 'test' check (environment in ('test', 'live')),
  payload jsonb not null,
  processed_at timestamptz,
  received_at timestamptz not null default now()
);

create index webhook_events_received_at_idx on public.webhook_events (received_at desc);
create index webhook_events_event_name_idx on public.webhook_events (event_name);

alter table public.webhook_events enable row level security;

-- Public plan registry (configuration records, not secrets).
create policy "public read payment plans" on public.payment_plans for select to anon using (true);
create policy "authenticated read payment plans" on public.payment_plans for select to authenticated using (true);

-- Users can read only their own subscription row. No client write access.
create policy "users read own subscription"
on public.user_subscriptions for select to authenticated
using ((select auth.uid()) = user_id);

-- Users can read only their own transactions (if user_id is present). No client write access.
create policy "users read own payment transactions"
on public.payment_transactions for select to authenticated
using (user_id is not null and (select auth.uid()) = user_id);

-- Webhook/event rows are service-role only (no client policies).

-- Register the six Razorpay plan IDs confirmed in Test Mode with owner-confirmed USD prices.
insert into public.payment_plans (id, plan_name, tier, amount_usd, interval_months, environment)
values
  ('plan_UDRVcegfiBaSbW', 'Premium Monthly', 'premium', 9.99, 1, 'test'),
  ('plan_UDRaxcZtqtaKUF', 'Premium Annual', 'premium', 99.00, 12, 'test'),
  ('plan_UDRbmYRN8f9Obj', 'Professional Monthly', 'professional', 19.99, 1, 'test'),
  ('plan_UDRcOTs5BsHBZc', 'Professional Annual', 'professional', 199.00, 12, 'test'),
  ('plan_UDRdDbZFbAjrtn', 'Institutional Monthly', 'institutional', 99.00, 1, 'test'),
  ('plan_UDRdpWrqfPXcZ0', 'Institutional Annual', 'institutional', 999.00, 12, 'test')
on conflict (id) do nothing;

-- Least privilege: authenticated users may only read allowed rows via RLS.
revoke all on public.payment_plans from anon, authenticated;
grant select on public.payment_plans to anon, authenticated;

revoke all on public.user_subscriptions from anon, authenticated;
grant select on public.user_subscriptions to authenticated;

revoke all on public.payment_transactions from anon, authenticated;
grant select on public.payment_transactions to authenticated;

revoke all on public.webhook_events from anon, authenticated;

-- service_role is used by server-side webhook/payment processing only.
grant select, insert, update, delete on public.payment_plans to service_role;
grant select, insert, update, delete on public.user_subscriptions to service_role;
grant select, insert, update, delete on public.payment_transactions to service_role;
grant select, insert, update, delete on public.webhook_events to service_role;
