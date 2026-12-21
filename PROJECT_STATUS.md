# PhysioMotion AI — Project Status

_Last updated: 2026-12-18_

## Current checkpoint

The **anatomy + liquid-glass redesign upgrade** is implemented on `main`,
verified locally, and **live in Production** at
<https://physiomotion-ai-nine.vercel.app> via deployment
`dpl_24cWPNay3mLCdeyEGjAbbvF4yweL` (Vercel metadata commit `6840de8`,
containing upgrade code from `a8d38ae`). Local checks all passed: lint,
typecheck, 71 unit tests (14 files), 36 Playwright e2e cases (35 passed, 1
intentional desktop skip), production build, `npm audit`, PGlite migration
validation and Supabase integration probes. Post-deploy live smoke checks
passed; details are recorded in `DEPLOYMENT.md` and `TEST_REPORT.md`.

The production app remains an **educational prototype**. It now serves the
full-app liquid-glass redesign, real licensed anatomy atlas (151 structures,
239,804 triangles), 3D anatomy lab, movement-specific draft anatomical
illustrations, learning-progress page, quiz/viva placeholder and validated AI
viewer tools, on top of the existing Supabase Auth, practice tools,
learning-activity tracking and AI study partner integrations.

**Not yet verified end-to-end:** sign-up email confirmation, sign-in with a
confirmed account, session-backed persistence flows, authenticated
`/api/ai/chat` requests (including viewer tool commands), and browser visual
inspection of signed-in-only pages, because no confirmed hosted test
account/inbox exists. The prototype remains an educational draft product with
0 source-verified movement records and 0 clinically reviewed animations.

## Verified environment and infrastructure

- Node.js `v26.15.0`, npm `11.21.3`.
- Git: branch `main`, private remote `sandii087/PhysioMotion-AI`; live
  Production deployment `dpl_24cWPNay3mLCdeyEGjAbbvF4yweL` serves commit
  `6840de8` (upgrade code `a8d38ae`); documentation commit recording live
  results follows on `main` without redeploy. Details in `DEPLOYMENT.md`.
  Upgrade commit was initially blocked by Vercel Hobby attribution because the
  team owner's Vercel account has no GitHub login; resolved via owner-email git
  attribution on `6840de8` (no account/plan change).
- Vercel Hobby project `physiomotion-ai` (team `keeponn87-7349`), Node.js
  26.x. Environment variables present for Development/Preview/Production:
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
  `RIVAL_AGENT_URL`, `RIVAL_API_KEY`, `GEMINI_API_KEY` (names only; values
  server-side/hidden). Vercel GitHub auto-deploy is not connected.
- Hosted Supabase project migrations applied: 3; 27 public tables all with RLS
  enabled; all application/auth tables currently have 0 rows. Hosted migration
  versions differ from local migration filenames; reconcile before any
  `supabase db push`.
- Supabase Auth hosted settings: email sign-in enabled, sign-ups enabled,
  `mailer_autoconfirm: false` (email confirmation required). Production
  redirect URL configuration for confirmation/reset emails still needs to be
  verified/added in Supabase Auth.
- Local `.env.local` exists (mode `0600`), git-ignored and untracked; secret
  scan of all project source, public assets and built `.next/static` client
  files: 0 matches for all 5 configured variable values.
- Supabase CLI `3.7.0` via `npx`; Docker and `psql` absent, so validation uses
  disposable PGlite (`npm run db:validate`) instead of local Supabase/pgTAP.
- Supabase security advisors still report 2 WARN findings for the
  platform-managed `public.rls_auto_enable()` helper executable by
  `anon`/`authenticated`; not created by app migrations and not remediated on
  hosted because MCP access is read-only.

## Upgrade highlights

| Area | Implemented | Status |
|---|---|---|
| Design system | Liquid-glass light + coordinated dark-navy theme, glass panels, gradient ambience, typography scale, CSS transitions, reduced-motion/touch fallbacks, loading/error/not-found states | Complete; visually inspected via local screenshots for public pages; signed-in pages styled but not browser-verified |
| Navigation shell | Floating left glass dock with active route indicator, collapsible desktop state persisted by cookie/localStorage, mobile drawer, theme toggle persisted by cookie/localStorage, Cmd/Ctrl+K to library, skip link | Complete; e2e covers shortcut, mobile drawer, dark theme, Axe |
| Pages | `/` redesigned dashboard, `/library`, `/movements/[slug]`, `/anatomy` (new), `/progress` (new), `/quiz-viva` (new honest placeholder), `/pricing` (new, USD prices via `formatUsd`), `/tutor`, `/account`, study/flashcards/auth pages restyled through shared design system | Implemented; guest pages tested; signed-in pages unverified in browser |
| Licensed anatomy asset | Z-Anatomy / BodyParts3D curated GLB: 151 structures (40 bone, 82 muscle, 14 ligament, 2 tendon, 13 skin), 239,804 triangles, 5.2 MB; manifest; attribution/license file; Blender pipeline + README | Built and integrated; license/attribution documented; content not clinically reviewed |
| Anatomy viewer | R3F scene on licensed rig; orbit/zoom, camera views, play/pause/scrub/speed, compare, mode switching (skeletal, muscular, external, combined, transparent, isolate, joint focus), labels, planes/axes, hide/show, joint presets, structure browser, mobile framing, fullscreen | Implemented and e2e-tested for key interactions; draft/unreviewed |
| Movement motions | 8 movement-specific draft rigid-segment illustrations with own descriptions, joint/plane/axis notes, highlighted muscles, limitations and compare/opposing arcs | Implemented; draft (`anatomical-draft`); 0 clinically reviewed |
| AI study partner | Provider configuration indicators, streaming UI, suggested prompts, movement context, viewer control panel, `[[viewer:{...}]]` tool commands parsed/stripped client-side and validated against allowlists | Implemented; authenticated route/tools unverified with a signed-in session |
| Practice tools | Study planner, flashcards, progress page, account settings, learning events (including comparison/play) | Implemented; signed-in persistence unverified end-to-end |

## Factual baseline

- Local starter vocabulary: **8 draft terms**.
- Source-verified/published movement records: **0**.
- Licensed anatomy atlas assets: **1 GLB** + manifest (CC BY-SA 4.0 derivative of Z-Anatomy / BodyParts3D).
- Curated anatomy structures: **151** (40 bone, 82 muscle, 14 ligament, 2 tendon, 13 skin segments); **239,804 triangles**; 5.2 MB.
- Movement-specific draft illustrations: **8** (`anatomical-draft`).
- Reviewed/clinically validated animations: **0**.
- Quizzes/viva practice feature: **not implemented** (honest placeholder page + nav "Soon").
- AI providers live-verified with minimal probes (earlier on 2026-12-18): **2** (Gemini, CortexOne Rival).
- Authenticated AI chat route verified with a signed-in session: **0**.
- Hosted database migrations applied: **4**; hosted public tables with RLS: **31 of 31**; hosted rows of application/auth data: **0**.
- Automated tests: **77 unit tests / 15 files passed**; **35 e2e passed + 1 intentional skip (36 cases across desktop Chromium + Pixel 7 mobile)**.
- Browser visual inspection: local screenshots reviewed for home (desktop light/dark, mobile, tablet), library (desktop, mobile with drawer), movement detail (desktop, tablet, mobile, mobile compare), anatomy lab (desktop, mobile, mobile compare), login (desktop), register (desktop/mobile), forgot-password (mobile), quiz-viva (desktop), 404 (desktop).
- Production smoke checks: **passed** for public routes/content, guest redirects (including `/progress`), 401 API gates, GLB/manifest/license integrity (GLB SHA-256 matched), and 0 secret matches across 17 live static assets; signed-in flows and authenticated AI requests remain unverified.

## Remaining integration requirements

- **Signed-in E2E verification:** confirm an account through email, then test
  sign-in, profile bootstrap, planner, flashcards, learning events/progress,
  account, dashboard stats, and `/api/ai/chat` for Gemini and Rival including
  viewer tool commands; visually inspect signed-in pages.
- **Supabase Auth URLs:** add/verify
  `https://physiomotion-ai-nine.vercel.app/auth/callback` in Auth Redirect
  URLs so production confirmation/reset links return to production.
- **Hosted advisor remediation:** revoke `EXECUTE` on
  `public.rls_auto_enable()` from `public`, `anon`, `authenticated` via a
  future migration with authorized hosted write access.
- **Shared rate limiter / abuse controls:** current limiter is in-memory per
  instance; use a shared store or edge firewall before real traffic.
- **AI persistence (optional):** requires a server-only service-role
  credential; not configured.
- **Content/clinical review:** review anatomy descriptions, muscle-role
  mappings, joint presets, rig motion arcs and draft movement notes with a
  qualified anatomy educator/clinician before removing draft labels; source
  licenses/attribution are documented in `ASSET_LICENSES.md`.
- **Quizzes/viva implementation:** future feature; keep marked unavailable
  until real question data/validation exists.
- **Vercel GitHub auto-deploy:** account owner must add a GitHub Login
  Connection, then `vercel git connect`.
- **Local Supabase stack/pgTAP:** run when Docker is available; keep migration
  history reconciled before any hosted CLI push.

## Next steps

1. Confirm a hosted test account and run the signed-in end-to-end
   verification checklist; record results in `TEST_REPORT.md`.
2. Configure Supabase Auth production redirect URLs.
3. Add a reviewed migration for the `rls_auto_enable` advisor warning when
   hosted write access is authorized.
4. Replace the in-memory limiter with a shared store before broader release.
5. Complete license/source and clinical review for anatomy/motion content; keep
   all content labeled draft until reviewed.
6. Optionally implement quizzes/viva with reviewed questions and honest
   assessment disclaimers.

## Payment integration checkpoint (2026-12-18)

Implemented server-side Razorpay Test Mode integration (live payments
remain disabled):

- `lib/payments/config.ts`, `lib/payments/razorpay.ts`,
  `lib/payments/webhook.ts`, `lib/payments/subscriptions.ts`.
- Routes: `POST /api/payments/create-subscription`,
  `POST /api/payments/webhook`, `GET /api/payments/status`.
- Migration `supabase/migrations/20261218120000_payment_subscriptions.sql`
  (local validation: 4 migrations, 31 RLS-protected tables). Adds
  `public.payment_plans`, `public.user_subscriptions`,
  `public.payment_transactions`, `public.webhook_events`.
- New payment tests: 35 across config/plan registry/integer-cent pricing,
  formatUsd display, isPaymentProcessingEnabled gate, webhook signature
  verification (valid/tampered/missing/stale), event extraction/classification,
  dedupe, subscription registry (pending-until-verified activation with
  plan/amount/currency match checks), Razorpay client with injected fetch,
  webhook route and persistent dedupe store.
- `npm run verify:razorpay` passes 51/51 checks: environment separation,
  plan list, and all six plans against the official schema
  (`interval=1`, `period` monthly/yearly, `item.amount` in integer cents,
  `item.currency=USD`).

Blockers / owner actions:

- Re-enter the correct test-mode key id in `.env.local`; then re-run
  `npm run verify:razorpay` to confirm all six plans (USD 9.99/99, USD
  19.99/199, USD 99/999; monthly/yearly).
- Set `RAZORPAY_WEBHOOK_SECRET` and configure the webhook endpoint in the
  Razorpay dashboard (exact steps in `PAYMENT_SETUP.md`).
- Set `RAZORPAY_ALLOW_TEST_MODE=true` only for authorized test users.
- Hosted migration application, webhook delivery and processing are not
  yet verified.


## Revenue/entitlements checkpoint (2026-12-18, continuation)

Implemented (server-side, no fabricated analytics):
- `lib/entitlements.ts`: plan-tier resolution from active subscription record (free/premium/professional/institutional), owner access check via `OWNER_EMAILS`/`OWNER_USER_IDS` env allowlist or `administrator` role. Tests added.
- AI chat (`/api/ai/chat`) now uses plan-aware per-minute rate limits (free 8, premium 20, professional 40, institutional 60).
- `/pricing` now includes a checkout CTA (`components/pricing-checkout.tsx`) that calls `/api/payments/create-subscription`; server still enforces auth + payments-disabled/test-mode gating.
- `/owner` owner-only dashboard (server-protected redirect) shows honest configuration/availability status: payments enabled/test mode/webhook/durable-store configured, plan catalog (USD), and explicit "unavailable/not recorded" for metrics that require service-role-backed records. No financial values are fabricated.
- Anatomy lab viewer: added side-panel show/hide toggle (PanelRight control) so the 3D canvas can use full space when panels compete.

Remaining blockers (unchanged): no service-role Supabase credential configured for durable payment/user-count/webhook analytics; hosted migration not applied; webhook secret/delivery not verified; commercial hosting eligibility unresolved; live payments remain disabled.

## Agentic upgrade checkpoint (2026-12-21)

Full details in `AGENTIC_UPGRADE_REPORT.md`. Summary:

- **Audit:** Both MCPs verified read-only. Rival: 1 existing orchestrator agent
  (7 runs incl. 5 A2A probes Dec 17–18), 0 workflows initially, free plan,
  ~$1 run balance, both `PhysioMotion-AI-Runtime*` keys at **0 usage**. Supabase:
  32 RLS tables; hosted `ai_usage_events` shows only 2 chats, both Gemini.
  **Root cause of zero Rival usage:** tutor defaults to Gemini and no learner
  has ever selected Rival; the deployed Rival path remains unverified with a
  signed-in session (see report).
- **Rival resources created (private, not run, not published):** 5 specialist
  sub-agents attached to the existing orchestrator (anatomy/biomechanics,
  educational research, examination/revision, study planning, movement
  visualization), 1 sourced knowledge entry added, and 5 draft workflows
  (`active: false`, `graph: null` — node schema unpublished, so functional
  Rival workflow graphs are **not** claimed). No ritual schedule was created;
  recurring execution awaits owner cost/permission approval. No run balance
  was consumed.
- **App-side multi-agent implementation:** deterministic specialist router
  (`lib/agents/`), 10 structured tools (`lib/tools/catalog.ts`,
  `POST /api/ai/tools`, session-auth + rate-limited), local RAG with
  attribution/dedup/draft labelling (`lib/knowledge/retrieve.ts`), chat-route
  integration (tools run before the model call, `x-agent-*` headers), and
  redacted structured traces with deterministic evaluation + AgentLens-v1
  export (`lib/agents/trace.ts`). New local-only migration
  `20261221120000_agent_traces.sql` validated in PGlite, **not applied hosted**.
- **Corpus honestly unchanged at 39 draft movements** (8 core + 31 sourced
  pipeline) and 151 structures; 0 reviewed/published. One candidate record
  was prepared and reverted for lack of a draft motion; the 200-movement goal
  remains future sourced-import work.
- **Verified:** lint, typecheck, 121 unit tests (23 files), PGlite migration
  validation, movement-record validation, production build, integration
  probes 6/6, local 401 smoke checks for new/changed APIs.
- **Preserved:** liquid-glass UI, auth, viewer, payments (`PAYMENTS_ENABLED=false`), USD prices, owner dashboard.
- **Open:** signed-in Rival-selected chat verification, Rival function
  attachment (needs a server-to-server tool credential), functional Rival
  workflow graphs, hosted trace-table application, AgentLens live wiring.
- **Deployed 2026-12-21:** commit `0057664` pushed to `main` and deployed to
  Vercel Production (`physiomotion-3b0z5e8f4-keeponn87-7349.vercel.app` →
  <https://physiomotion-ai-nine.vercel.app>). Live smoke: public pages 200,
  `/tutor` guest 307, unauthenticated `/api/ai/tools` and `/api/ai/chat` 401.
  Payments remain disabled; hosted `agent_traces` migration not applied.

## Functional Rival continuation (2026-12-21, second session)

- **Rival runtime verified:** one approved minimal A2A probe succeeded (HTTP 200; run recorded `a2a/success`, 48 tokens). Both saved user runtime keys were granted A2A access to the orchestrator via the official a2a/keys endpoint. Caveat: the working local credential is not either listed user key (both still show 0 usage), so the Vercel-held credential identity remains unconfirmed; signed-in Rival chat in the deployed site is still the final proof. Measured balance change across all approved runs: $0.00.
- **Workflows genuinely functional (1 of 5 published):** all five drafts now carry accepted graphs (Manual Trigger -> orchestrator agent -> Result). Movement Learning was run end-to-end successfully (cost $0) and **published v0.1.0** (org-private, validation passed). The other four await their own successful run before publishing (separate billable actions, not executed beyond the approved three).
- **Delegation validated:** one orchestrator chat used 5 sub-agent tool calls (anatomy, research, examination, study-planning visible in run record), 0 tool errors.
- **Server-to-server tool auth implemented app-side:** `/api/ai/tools` accepts `x-physiomotion-tool-key` (constant-time, env `PHYSIOMOTION_TOOL_API_KEY`, progress tool forbidden for machine auth, verified 401/403/200 locally). Rival function creation via MCP is blocked by multipart-vs-JSON mismatch (evidence in report); bridge source is committed at `rival-functions/physiomotion_tools.py` for dashboard upload + documented attach contract.
- **agent_traces migration reviewed:** hosted table still absent (32 tables); local file comment corrected to match service-role-only policy, retention index added; PGlite passes. Still not applied hosted.
- **Activity panel + Gemini fallback:** tutor now renders per-reply agent activity (specialist, tools, sources, completion) from the `x-agent-activity` header; Rival provider failures fall back to Gemini streaming with trace/panel annotation.
- **Movements:** 51 total draft records (+12 sourced, each with draft motion). 200-goal remains future work.
- **Tests:** 126 unit tests pass; lint/typecheck/build pass. Details in `AGENTIC_UPGRADE_REPORT.md`.

- **Deployed 2026-12-21 (second session):** commit `0fa2279` pushed and deployed to Vercel Production (`physiomotion-6yd63lt1y-keeponn87-7349.vercel.app` -> https://physiomotion-ai-nine.vercel.app). Note: `PHYSIOMOTION_TOOL_API_KEY` is not yet set in Vercel — machine auth activates when the owner creates the key (generate locally, set in Vercel + Rival function env, never commit). Payments remain disabled; hosted `agent_traces` migration still not applied.
