#!/usr/bin/env node
// Safe, read-only Razorpay Test Mode verification.
// Reads .env.local (or process.env overrides), verifies the test-mode
// credentials and each configured Plan ID via the official Razorpay API.
// NEVER prints secret values, key IDs, or any credential material.
import fs from 'node:fs';

const EXPECTED_PLANS = [
  { env: 'RAZORPAY_PREMIUM_MONTHLY_PLAN_ID', name: 'Premium Monthly', amount: 999, frequency: 'monthly' },
  { env: 'RAZORPAY_PREMIUM_ANNUAL_PLAN_ID', name: 'Premium Annual', amount: 9999, frequency: 'yearly' },
  { env: 'RAZORPAY_PROFESSIONAL_MONTHLY_PLAN_ID', name: 'Professional Monthly', amount: 1999, frequency: 'monthly' },
  { env: 'RAZORPAY_PROFESSIONAL_ANNUAL_PLAN_ID', name: 'Professional Annual', amount: 19999, frequency: 'yearly' },
  { env: 'RAZORPAY_INSTITUTIONAL_MONTHLY_PLAN_ID', name: 'Institutional Monthly', amount: 9900, frequency: 'monthly' },
  { env: 'RAZORPAY_INSTITUTIONAL_ANNUAL_PLAN_ID', name: 'Institutional Annual', amount: 99900, frequency: 'yearly' },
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
check(!env.RAZORPAY_KEY_ID || /^rzp_test_/.test(env.RAZORPAY_KEY_ID), 'RAZORPAY_KEY_ID matches rzp_test_ format', env.RAZORPAY_KEY_ID ? 'malformed id' : 'missing');
check(!env.RAZORPAY_KEY_ID || /^rzp_live_/.test(env.RAZORPAY_KEY_ID) === false, 'RAZORPAY_KEY_ID is not a live key');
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
let listOk = false;
try {
  const res = await api('plans?limit=100');
  const body = await res.json();
  if (res.status === 200 && Array.isArray(body.plans)) {
    listOk = true;
    check(true, 'List plans via API (test-mode key)', `${body.plans.length} plans visible`);
  }
} catch (e) {
  check(false, 'List plans via API', e.message);
}
for (const plan of EXPECTED_PLANS) {
  const id = env[plan.env];
  try {
    const res = await api(`plans/${id}`);
    if (res.status !== 200) { check(false, `${plan.env} (${plan.name})`, `HTTP ${res.status}`); continue; }
    const body = await res.json();
    const amountOk = String(body.amount) === String(plan.amount) || Math.abs(body.amount - plan.amount) < 1e-9;
    check(amountOk, `${plan.name} amount`, `amount=${body.amount}, expected=${plan.amount}`);
    check(body.currency === 'USD', `${plan.name} currency`, `currency=${body.currency}`);
    check(String(body.interval?.count) === '1' && /month|year/.test(String(body.interval?.frequency ?? '')), `${plan.name} interval`, `interval=${JSON.stringify(body.interval)}`);
    check(!!body.id && String(body.id) === id, `${plan.env} resolves to configured plan ID`, 'id matches');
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
