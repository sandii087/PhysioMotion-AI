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
  paid_through_at timestamptz,
  last_event_at timestamptz,
  last_payment_id text,
  cancelled_at timestamptz,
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
  razorpay_subscription_id text not null references public.user_subscriptions (razorpay_subscription_id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete restrict,
  plan_id text not null references public.payment_plans (id),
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
  credited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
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

-- Enforce environment consistency across plan/subscription/transaction records.
create or replace function public.enforce_payment_environment_match()
returns trigger
language plpgsql
as $$
declare
  v_plan_env text;
  v_sub_env text;
begin
  if NEW.plan_id is not null then
    select environment into v_plan_env from public.payment_plans where id = NEW.plan_id;
    if v_plan_env is null then
      raise exception 'plan not found for %', NEW.plan_id;
    end if;
    if NEW.environment <> v_plan_env then
      raise exception 'environment mismatch: record % plan %', NEW.environment, v_plan_env;
    end if;
  end if;

  if TG_TABLE_NAME = 'payment_transactions' and NEW.razorpay_subscription_id is not null then
    select environment into v_sub_env from public.user_subscriptions where razorpay_subscription_id = NEW.razorpay_subscription_id;
    if v_sub_env is null then
      raise exception 'subscription not found for %', NEW.razorpay_subscription_id;
    end if;
    if NEW.environment <> v_sub_env then
      raise exception 'environment mismatch: transaction % subscription %', NEW.environment, v_sub_env;
    end if;
  end if;
  return NEW;
end;
$$;

create trigger user_subscriptions_env_match
before insert or update on public.user_subscriptions
for each row execute function public.enforce_payment_environment_match();

create trigger payment_transactions_env_match
before insert or update on public.payment_transactions
for each row execute function public.enforce_payment_environment_match();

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

-- Atomic webhook processing: dedupe + transaction record + subscription state change
-- in a single database transaction. Returns {status: 'ok'|'duplicate'|'pending_subscription'|'ignored', ...}.
create or replace function public.process_payment_webhook_event(
  p_provider_event_id text,
  p_event_name text,
  p_environment text,
  p_payload jsonb,
  p_subscription_id text default null,
  p_payment_id text default null,
  p_payment_status text default null,
  p_plan_id text default null,
  p_amount_cents integer default null,
  p_currency text default null,
  p_event_created_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub public.user_subscriptions%rowtype;
  v_plan public.payment_plans%rowtype;
  v_inserted boolean := false;
  v_existing_tx public.payment_transactions%rowtype;
  v_event_at timestamptz := coalesce(p_event_created_at, now());
  v_is_activation boolean := p_event_name in ('subscription.activated', 'subscription.charged', 'payment.captured');
  v_is_cancel boolean := p_event_name = 'subscription.cancelled';
  v_is_terminal boolean := p_event_name in ('subscription.halted', 'subscription.completed', 'subscription.expired');
  v_amount_usd numeric(10,2);
begin
  if p_provider_event_id is null or length(trim(p_provider_event_id)) = 0 then
    raise exception 'provider_event_id required';
  end if;
  if p_environment not in ('test', 'live') then
    raise exception 'invalid environment';
  end if;
  if p_event_name is null or length(trim(p_event_name)) = 0 then
    raise exception 'event_name required';
  end if;
  if p_amount_cents is not null and p_amount_cents < 0 then
    raise exception 'amount_cents invalid';
  end if;

  -- Dedupe: only treat as duplicate when already processed.
  insert into public.webhook_events (provider_event_id, event_name, environment, payload, processed_at)
  values (p_provider_event_id, p_event_name, p_environment, coalesce(p_payload, '{}'::jsonb), null)
  on conflict (provider_event_id) do nothing
  returning true into v_inserted;

  if not coalesce(v_inserted, false) then
    -- Existing row: lock it so concurrent retries cannot double-process.
    perform 1 from public.webhook_events
      where provider_event_id = p_provider_event_id
      for update;
    perform 1 from public.webhook_events
      where provider_event_id = p_provider_event_id and processed_at is not null;
    if found then
      return jsonb_build_object('status', 'duplicate', 'event_id', p_provider_event_id);
    end if;
    -- Unprocessed existing row: continue to retry processing below.
  end if;

  if p_subscription_id is null or length(trim(p_subscription_id)) = 0 then
    update public.webhook_events set processed_at = now() where provider_event_id = p_provider_event_id;
    return jsonb_build_object('status', 'ok', 'action', 'recorded', 'event_id', p_provider_event_id);
  end if;

  select * into v_sub
  from public.user_subscriptions
  where razorpay_subscription_id = p_subscription_id
  for update;

  if not found then
    -- Do not consume the event permanently; leave unprocessed so a retry can succeed
    -- after the subscription record is created.
    return jsonb_build_object('status', 'pending_subscription', 'event_id', p_provider_event_id, 'subscription_id', p_subscription_id);
  end if;

  -- Never allow environment cross-over.
  if v_sub.environment <> p_environment then
    raise exception 'environment mismatch for subscription';
  end if;

  select * into v_plan from public.payment_plans where id = v_sub.plan_id;
  if not found then
    raise exception 'plan not found for subscription';
  end if;
  if v_plan.environment <> p_environment then
    raise exception 'plan environment mismatch';
  end if;

  -- Ignore stale/out-of-order events.
  if v_sub.last_event_at is not null and v_event_at < v_sub.last_event_at then
    update public.webhook_events set processed_at = now() where provider_event_id = p_provider_event_id;
    return jsonb_build_object('status', 'ok', 'action', 'ignored_stale', 'event_id', p_provider_event_id);
  end if;

  -- Record transaction when payment id is present (idempotent, ownership from stored subscription).
  if p_payment_id is not null and length(trim(p_payment_id)) > 0 then
    select * into v_existing_tx
    from public.payment_transactions
    where razorpay_payment_id = p_payment_id
    for update;

    if found then
      -- Same payment id must not be reused for a different subscription/environment.
      if v_existing_tx.razorpay_subscription_id <> p_subscription_id then
        raise exception 'payment id already associated with a different subscription';
      end if;
      if v_existing_tx.environment <> p_environment then
        raise exception 'payment environment mismatch';
      end if;
      -- Record legitimate status transitions safely (do not overwrite ownership/plan/credited_at).
      update public.payment_transactions
      set status = case when p_payment_status in ('pending','authorized','captured','failed','refunded','disputed') then p_payment_status else status end,
          event = case when p_event_name in (
            'subscription.authenticated','subscription.activated','subscription.charged','subscription.pending',
            'subscription.halted','subscription.cancelled','subscription.completed','subscription.updated',
            'subscription.paused','subscription.resumed','payment.authorized','payment.captured','payment.failed',
            'payment.refunded','payment.dispute.created','payment.dispute.lost','payment.dispute.won','payment.dispute.closed'
          ) then p_event_name else event end,
          updated_at = now()
      where razorpay_payment_id = p_payment_id;
    else
      -- Only insert transaction rows with valid currency (DB also enforces USD).
      if coalesce(p_currency, 'USD') <> 'USD' then
        update public.webhook_events set processed_at = now() where provider_event_id = p_provider_event_id;
        return jsonb_build_object('status', 'ok', 'action', 'ignored_currency', 'event_id', p_provider_event_id);
      end if;
      -- Ownership/plan/environment are derived from stored subscription/plan, not caller input.
      v_amount_usd := coalesce((p_amount_cents::numeric / 100.0), 0);
      insert into public.payment_transactions (
        razorpay_payment_id, razorpay_subscription_id, user_id, plan_id,
        amount_usd, currency, status, environment, event, credited_at
      ) values (
        p_payment_id,
        p_subscription_id,
        v_sub.user_id,
        v_sub.plan_id,
        v_amount_usd,
        'USD',
        case when p_payment_status in ('pending','authorized','captured','failed','refunded','disputed') then p_payment_status else 'pending' end,
        p_environment,
        case when p_event_name in (
          'subscription.authenticated','subscription.activated','subscription.charged','subscription.pending',
          'subscription.halted','subscription.cancelled','subscription.completed','subscription.updated',
          'subscription.paused','subscription.resumed','payment.authorized','payment.captured','payment.failed',
          'payment.refunded','payment.dispute.created','payment.dispute.lost','payment.dispute.won','payment.dispute.closed'
        ) then p_event_name else 'subscription.updated' end,
        null
      );
      select * into v_existing_tx
      from public.payment_transactions
      where razorpay_payment_id = p_payment_id
      for update;
    end if;
  end if;

  -- Lifecycle updates.
  if v_is_cancel then
    update public.user_subscriptions
    set status = 'cancelled', cancelled_at = coalesce(cancelled_at, v_event_at), last_event_at = greatest(coalesce(last_event_at, v_event_at), v_event_at), updated_at = now()
    where razorpay_subscription_id = p_subscription_id;
    update public.webhook_events set processed_at = now() where provider_event_id = p_provider_event_id;
    return jsonb_build_object('status', 'ok', 'action', 'cancelled', 'event_id', p_provider_event_id);
  end if;

  if v_is_terminal then
    update public.user_subscriptions
    set status = case when p_event_name = 'subscription.halted' then 'halted' else 'expired' end,
        last_event_at = greatest(coalesce(last_event_at, v_event_at), v_event_at),
        updated_at = now()
    where razorpay_subscription_id = p_subscription_id;
    update public.webhook_events set processed_at = now() where provider_event_id = p_provider_event_id;
    return jsonb_build_object('status', 'ok', 'action', 'terminal_status', 'event_id', p_provider_event_id);
  end if;

  if p_event_name in ('payment.refunded', 'payment.dispute.lost') then
    update public.user_subscriptions
    set status = 'halted',
        last_event_at = greatest(coalesce(last_event_at, v_event_at), v_event_at),
        updated_at = now()
    where razorpay_subscription_id = p_subscription_id;
    update public.webhook_events set processed_at = now() where provider_event_id = p_provider_event_id;
    return jsonb_build_object('status', 'ok', 'action', 'refunded_or_disputed', 'event_id', p_provider_event_id);
  end if;

  if v_is_activation then
    -- Never reactivate cancelled/expired/halted subscriptions from delayed activation events.
    if v_sub.status in ('cancelled', 'expired', 'halted') then
      update public.webhook_events set processed_at = now() where provider_event_id = p_provider_event_id;
      return jsonb_build_object('status', 'ok', 'action', 'ignored_terminal_state', 'event_id', p_provider_event_id);
    end if;

    -- Require verified payment evidence and full match before granting paid access.
    if p_payment_id is null or length(trim(p_payment_id)) = 0 then
      update public.webhook_events set processed_at = now() where provider_event_id = p_provider_event_id;
      return jsonb_build_object('status', 'ok', 'action', 'ignored_missing_payment', 'event_id', p_provider_event_id);
    end if;
    if p_payment_status is distinct from 'captured' then
      update public.webhook_events set processed_at = now() where provider_event_id = p_provider_event_id;
      return jsonb_build_object('status', 'ok', 'action', 'ignored_unverified', 'event_id', p_provider_event_id);
    end if;
    if p_currency is distinct from 'USD' then
      update public.webhook_events set processed_at = now() where provider_event_id = p_provider_event_id;
      return jsonb_build_object('status', 'ok', 'action', 'ignored_currency', 'event_id', p_provider_event_id);
    end if;
    if p_plan_id is null or p_plan_id <> v_sub.plan_id then
      update public.webhook_events set processed_at = now() where provider_event_id = p_provider_event_id;
      return jsonb_build_object('status', 'ok', 'action', 'ignored_plan_mismatch', 'event_id', p_provider_event_id);
    end if;
    if p_amount_cents is null or (v_plan.amount_usd * 100)::integer <> p_amount_cents then
      update public.webhook_events set processed_at = now() where provider_event_id = p_provider_event_id;
      return jsonb_build_object('status', 'ok', 'action', 'ignored_amount_mismatch', 'event_id', p_provider_event_id);
    end if;

    -- Each unique captured payment ID extends paid_through_at exactly once.
    -- credited_at is the permanent source of truth (not last_payment_id alone).
    if v_existing_tx.razorpay_payment_id is not null and v_existing_tx.credited_at is not null then
      update public.user_subscriptions
      set last_event_at = greatest(coalesce(last_event_at, v_event_at), v_event_at),
          updated_at = now()
      where razorpay_subscription_id = p_subscription_id;
      update public.webhook_events set processed_at = now() where provider_event_id = p_provider_event_id;
      return jsonb_build_object('status', 'ok', 'action', 'already_credited', 'event_id', p_provider_event_id);
    end if;

    update public.payment_transactions
    set status = 'captured',
        event = case when p_event_name in (
          'subscription.authenticated','subscription.activated','subscription.charged','subscription.pending',
          'subscription.halted','subscription.cancelled','subscription.completed','subscription.updated',
          'subscription.paused','subscription.resumed','payment.authorized','payment.captured','payment.failed',
          'payment.refunded','payment.dispute.created','payment.dispute.lost','payment.dispute.won','payment.dispute.closed'
        ) then p_event_name else event end,
        credited_at = now(),
        updated_at = now()
    where razorpay_payment_id = p_payment_id;

    update public.user_subscriptions
    set status = 'active',
        last_payment_id = p_payment_id,
        paid_through_at = greatest(coalesce(paid_through_at, v_event_at), v_event_at) + make_interval(months => v_plan.interval_months),
        last_event_at = greatest(coalesce(last_event_at, v_event_at), v_event_at),
        updated_at = now()
    where razorpay_subscription_id = p_subscription_id;
    update public.webhook_events set processed_at = now() where provider_event_id = p_provider_event_id;
    return jsonb_build_object('status', 'ok', 'action', 'activated', 'event_id', p_provider_event_id);
  end if;

  -- Non-activation events: record as processed.
  update public.user_subscriptions
  set last_event_at = v_event_at, updated_at = now()
  where razorpay_subscription_id = p_subscription_id;
  update public.webhook_events set processed_at = now() where provider_event_id = p_provider_event_id;
  return jsonb_build_object('status', 'ok', 'action', 'recorded', 'event_id', p_provider_event_id);
end;
$$;

revoke all on function public.process_payment_webhook_event(text,text,text,jsonb,text,text,text,text,integer,text,timestamptz) from public, anon, authenticated;
grant execute on function public.process_payment_webhook_event(text,text,text,jsonb,text,text,text,text,integer,text,timestamptz) to service_role;
