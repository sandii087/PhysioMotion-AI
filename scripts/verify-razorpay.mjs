#!/usr/bin/env node
// Safe, read-only Razorpay Test Mode verification.
// Reads .env.local (or process.env overrides), verifies the test-mode
// credentials and each configured Plan ID via the official Razorpay API.
// NEVER prints secret values, key IDs, or any credential material.
import fs from 'node:fs';

const EXPECTED_PLANS = [
  { env: 'RAZORPAY_PREMIUM_MONTHLY_PLAN_ID', name: 'Premium Monthly', cents: 999, period: 'monthly' },
  { env: 'RAZORPAY_PREMIUM_ANNUAL_PLAN_ID', name: 'Premium Annual', cents: 9900, period: 'yearly' },
  { env: 'RAZORPAY_PROFESSIONAL_MONTHLY_PLAN_ID', name: 'Professional Monthly', cents: 1999, period: 'monthly' },
  { env: 'RAZORPAY_PROFESSIONAL_ANNUAL_PLAN_ID', name: 'Professional Annual', cents: 19900, period: 'yearly' },
  { env: 'RAZORPAY_INSTITUTIONAL_MONTHLY_PLAN_ID', name: 'Institutional Monthly', cents: 9900, period: 'monthly' },
  { env: 'RAZORPAY_INSTITUTIONAL_ANNUAL_PLAN_ID', name: 'Institutional Annual', cents: 99900, period: 'yearly' },
];

function readEnv() {
  const env = {};
  let path = process.env.ENV_FILE;
  if (!path) path = '.env.local';
  if (!fs.existsSync(path)) {
    console.log('FAIL: .env.local not found');
    process.exit(1);
  }
  for (const line of fs.readFileSync(path, 'utf8').split('\n')) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (m) env[m[1]] = m[2];
  }
  return env;
}

const results = [];
function check(ok, label, detail) {
  results.push({ ok, label });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' — ' + detail : ''}`);
}

const env = readEnv();

// Environment separation checks (no secrets printed).
check(!!env.RAZORPAY_KEY_ID, 'RAZORPAY_KEY_ID present');
check(!!env.RAZORPAY_KEY_SECRET, 'RAZORPAY_KEY_SECRET present');
check(!env.RAZORPAY_WEBHOOK_SECRET || env.RAZORPAY_WEBHOOK_SECRET === 'REPLACE_ME', 'RAZORPAY_WEBHOOK_SECRET not configured (expected until owner adds it)');
check(env.PAYMENTS_ENABLED === 'false', 'PAYMENTS_ENABLED=false (real payments disabled)', `PAYMENTS_ENABLED=${env.PAYMENTS_ENABLED ?? 'unset'}`);
check(!env.RAZORPAY_KEY_ID || /^rzp_test_/.test(env.RAZORPAY_KEY_ID), 'RAZORPAY_KEY_ID is a test-mode key (rzp_test_)');
check(!env.RAZORPAY_KEY_ID || !/^rzp_live_/.test(env.RAZORPAY_KEY_ID), 'RAZORPAY_KEY_ID is not a live key');
check(!env.RAZORPAY_KEY_SECRET || !/^rzp_live_/.test(env.RAZORPAY_KEY_SECRET), 'RAZORPAY_KEY_SECRET is not a live key');
for (const plan of EXPECTED_PLANS) check(!!env[plan.env], `${plan.env} present`);

// Live API calls (read-only: list + single-plan fetch). Never logs secrets.
const keyId = env.RAZORPAY_KEY_ID;
const keySecret = env.RAZORPAY_KEY_SECRET;
if (!keyId || !keySecret) {
  console.log('SKIP  API verification: credentials missing');
  for (const r of results) if (!r.ok) process.exitCode = 1;
  process.exit(process.exitCode || 0);
}
async function api(path) {
  // Razorpay API authentication: Basic auth with base64(key_id:key_secret).
  const auth = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  return fetch(`https://api.razorpay.com/v1/${path}`, { headers: { Authorization: auth } });
}

// List plans (read-only) to confirm the six expected plans exist and no
// duplicate plan creation is needed.
try {
  const res = await api('plans');
  const body = await res.json();
  if (res.status !== 200) {
    check(false, 'List plans via API', `HTTP ${res.status}`);
  } else {
    const list = Array.isArray(body) ? body : ((body && Array.isArray(body.items)) ? body.items : []);
    if (list.length === 0) {
      check(false, 'List plans via API', 'no plans returned');
    } else {
      const listedIds = new Set(list.map((p) => String(p && p.id)));
      check(true, 'List plans via API (test-mode key)', `${list.length} plans visible`);
      for (const plan of EXPECTED_PLANS) {
        check(listedIds.has(env[plan.env]), `${plan.env} (${plan.name}) is listed`, 'plan id present in list');
      }
    }
  }
} catch (e) {
  check(false, 'List plans via API', e.message);
}

// Fetch each plan by ID and validate the official schema:
//   interval (integer, 1), period (monthly|yearly), item.amount (integer
//   cents), item.currency ('USD').
for (const plan of EXPECTED_PLANS) {
  try {
    const res = await api(`plans/${env[plan.env]}`);
    if (res.status !== 200) {
      check(false, `${plan.env} (${plan.name})`, `HTTP ${res.status}`);
      continue;
    }
    const planData = await res.json();
    check(planData.id === env[plan.env], `${plan.env} resolves to configured plan ID`, 'id matches');
    check(planData.interval === 1, `${plan.name} interval`, `interval=${planData.interval}`);
    check(planData.period === plan.period, `${plan.name} period`, `period=${planData.period}`);
    check(planData.item?.amount === plan.cents, `${plan.name} amount (integer cents)`, `amount=${planData.item?.amount}, expected=${plan.cents}`);
    check(planData.item?.currency === 'USD', `${plan.name} currency`, `currency=${planData.item?.currency}`);
  } catch (e) {
    check(false, `${plan.env} (${plan.name})`, e.message);
  }
}

const livePlanIds = Object.values(env).filter((v) => /^plan_/.test(v));
check(livePlanIds.length === 6, 'Exactly six plan IDs configured', `${livePlanIds.length} plan IDs`);

const failed = results.filter((r) => !r.ok);
console.log(`\nSummary: ${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.log('Failed checks:');
  for (const f of failed) console.log(`  - ${f.label}`);
  process.exitCode = 1;
}
