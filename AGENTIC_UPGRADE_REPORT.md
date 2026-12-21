# PhysioMotion AI — Agentic Upgrade Report

_Last updated: 2026-12-21_

This report records **actual** implementation and verification results from the
advanced agentic upgrade session. Anything marked "not verified", "draft" or
"blocked" was not completed end-to-end and must not be treated as working.

## Phase 1 — Infrastructure audit (verified with read-only calls)

### Rival Account MCP — connected and verified

- `list_agents` returned exactly **1 agent**: "PhysioMotion AI — Physiotherapy
  Learning Assistant" (`9bc68de1-72e0-4693-8e9b-c375897efb74`, status `active`,
  created 2026-12-17). `search_my_tools("PhysioMotion")` returned the same
  single agent; no other PhysioMotion agent existed before this upgrade.
- `get_agent` returned the full orchestrator configuration: long educational
  instructions (intake, explain/compare/quiz/viva/study-plan formats, research
  honesty rules, safety/privacy rules), artifact instructions, theme, 2 text
  knowledge entries (integration spec + core anatomical reference),
  `web_search_enabled: true`, `memory_enabled: false`, `selected_kb: null`,
  `sub_agents: []` (before this upgrade), `integrations: []`.
- `list_agent_runs`: **7 runs** — 5 with `trigger_kind: "a2a"` on
  2026-12-17/18 (the earlier `READY` verification probes, model
  `deepseek/deepseek-v4-flash-0731`, 33–43 output tokens) and 2 `chat` runs.
  Tool call count 0 on all runs.
- `list_agent_versions`: `data: null` (no saved versions listed).
- `list_workflows`: `data: null` — **0 workflows existed** before this upgrade.
- `list_api_keys` (secret values never returned):
  - `OpenCode-PhysioMotion-Builder` — kind `agent`, scopes `[build, read]`,
    usage_count 12 (this MCP session and earlier builder use), last used
    2026-12-21. This is the management key; it is **not** an application
    runtime key and must never be deployed to Vercel.
  - `PhysioMotion-AI-Runtime-v2` — kind `user`, scopes `[]`, **usage_count 0,
    last_used_at null**.
  - `PhysioMotion-AI-Runtime` — kind `user`, scopes `[]`, **usage_count 0,
    last_used_at null**.
  - `Sandy-Mac-AI-Assistant` — unrelated key, usage_count 3 (not touched).
- `get_subscription`: plan `free` ("Free Personal Workspace"), status active.
- `get_run_balance`: total ≈ $0.99999 (the $1 one-time free run balance minus
  ~$0.000008 from earlier probe runs). **No paid runs were executed in this
  upgrade session**; agent/workflow creation does not itself run models.
- `search_endpoints` / `describe_endpoint` confirmed supported operations this
  key may call, including: create/list agents, attach sub-agents
  (`POST /api/v1/rival-agents/:agentId/subagents`), attach agent functions,
  add agent knowledge (`POST .../:agentId/knowledge`), knowledge bases,
  functions (create/publish/execute), workflows (create/run/publish),
  rituals + ritual schedules, API keys, usage/subscription reads. Several
  endpoints have **no published schema** ("Send the fields the summary
  implies; a 400 response names what is missing") — see Blockers.

### Supabase MCP — connected and verified (read-only)

- `list_tables`: **32 public tables, all with RLS enabled.** Non-empty:
  `profiles` 2, `user_roles` 2, `learning_events` 39, `payment_plans` 6,
  `user_subscriptions` 5, `payment_transactions` 1, `webhook_events` 1,
  `ai_usage_events` 2. All other application tables 0 rows.
- `list_migrations`: 5 hosted migrations (`foundation`,
  `harden_content_policies_and_fk_indexes`, `auth_profile_bootstrap`,
  `payment_subscriptions`, `ai_usage_and_quota`).
- `get_issues`: security complete — warnings remain for
  `public.rls_auto_enable()` executable by `anon`/`authenticated`, leaked
  password protection disabled, and `enforce_payment_environment_match`
  mutable search_path; info items for `webhook_events` RLS-without-policy,
  one unindexed FK, and unused indexes. None were changed (hosted writes are
  out of scope per `AGENTS.md`: Supabase MCP is read-only here; migrations are
  built/validated locally only).
- Targeted SQL aggregates: `ai_usage_events` contains **2 rows, both
  `provider = "gemini"`** (2026-12-18 and 2026-12-20); `learning_events`
  breaks down as view 26 / animation_play 10 / comparison 3;
  `public.movements` has 0 rows (the app serves its local draft catalog).

### Why both Rival runtime keys show zero usage — root cause found

1. **The deployed tutor defaults to Gemini.** In `components/ai-tutor.tsx`
   the initial provider is `"gemini"` whenever a Gemini key is configured
   (it is, in Vercel and locally). Rival is only used if the learner manually
   selects it, and there is no automatic fallback either way.
2. **No learner chat has ever selected Rival.** Hosted `ai_usage_events`
   shows only 2 AI chats ever recorded, both Gemini. Zero Rival chats ⇒
   zero usage on any Rival runtime key, regardless of key validity.
3. The 5 successful A2A runs on 2026-12-17/18 were direct verification
   probes (`READY`), run with the probe credential during integration
   testing — they predate any learner use and do not represent app traffic.
   The two listed runtime keys are `kind: "user"` with empty `scopes`; the
   audit cannot prove which credential Vercel's `RIVAL_API_KEY` currently
   holds (values are server-only and were not printed), so whether the
   *deployed* Rival path would succeed today remains **unverified without a
   live signed-in Rival-selected chat or a new minimal probe** (which would
   consume run balance and needs owner approval).

**Determination:** the deployed AI tutor uses **Gemini by default**; Rival is
an opt-in alternate that has never handled a real learner chat. The app's
Rival A2A v0.3 adapter (`lib/ai/rival.ts`) exists and was probe-verified on
2026-12-18, but the authenticated `/api/ai/chat` Rival path is still not
verified end-to-end with a signed-in session.

### A2A integration (existing)

Unchanged and intact: server-only adapter, host allowlist
`cortexone-api.rival.io`, `message/send` with `A2A-Version: 0.3`, blocking
responses, reply extraction from artifacts/message/history/status, 45 s
timeout, safe error mapping. See `RIVAL_INTEGRATION.md`.

## Phase 2 — Multi-agent architecture

Existing agent preserved as orchestrator (configuration not modified).
Five specialist sub-agents were **actually created and attached** via the
Rival Account MCP (`POST /api/v1/rival-agents/:agentId/subagents` with a
`define` spec — the 400 error on the first attempt named the required field,
which is how the shape was learned from the official API, not invented):

| Specialist | Rival sub-agent ID | App-side role |
|---|---|---|
| Anatomy and Biomechanics | `2106c8e0-9b4c-4994-86ab-9668da4aeb71` | Deterministic explainer prompts/tools |
| Educational Research | `6a7edf33-caea-438b-bff4-a53777d02748` | RAG-only answers with citations |
| Examination and Revision | `d86634d6-f7c5-45af-908a-aff850e49dd5` | Deterministic quiz/viva/flashcards |
| Personalized Study Planning | `a95b9381-a545-46a6-b0c0-9bff7e4a4d71` | Deterministic schedules |
| Movement Visualization | `9dafc386-424a-4b45-b74b-2cfc0a534bce` | Allowlisted viewer commands only |

Verified afterwards with `get_agent`: all 5 appear in `sub_agents` on the
orchestrator. They are private to the owner's organization, **not published
as standalone agents and not run** (running them consumes run balance and
needs approval). App-side, the same five roles are implemented
deterministically in `lib/agents/registry.ts` + `lib/agents/router.ts` —
intent routing uses keyword rules, **no extra model calls**, so chat latency
and cost do not increase for routing. There are no duplicate standalone
agents.

## Phase 3 — MCP and custom tools

App-side structured tools (`lib/tools/catalog.ts`, validated in
`lib/agents/tools-api.ts`, exposed at `POST /api/ai/tools`):

- `search_movements`, `get_movement` — over the 39-record local draft catalog.
- `search_anatomy_structures` — over the 151 curated licensed structures.
- `compare_movements` — exactly two known slugs; honest error otherwise.
- `list_animations` — movements with draft (`anatomical-draft`) illustrations.
- `generate_quiz` — deterministic, reuses `lib/quiz.ts` generation.
- `generate_viva_questions` — deterministic prompts + expected points.
- `create_flashcards` — deterministic term/definition cards.
- `create_study_schedule` — deterministic multi-day plan (prototype intervals,
  explicitly not a validated spaced-repetition protocol).
- `get_student_progress` — **server-scoped only**: the route fetches the
  signed-in user's own `learning_events` (RLS + explicit `user_id` filter);
  clients cannot supply a user id or rows. Unavailable contexts fail honestly.

`/api/ai/tools` requires a signed-in session, is rate-limited (30/min/user,
in-memory), caps bodies at 16 KiB, and returns structured JSON with draft
status and sources. Unauthenticated calls return `401` (verified locally).

**Viewer control** remains the existing allowlisted `[[viewer:{...}]]`
protocol (no arbitrary JavaScript ever): select/load movement, highlight
muscles, select structure (bones included), change viewing angle
(front/posterior/side/three-quarter), switch visualization mode, play/pause,
scrub progress, playback speed 0.1–3, compare toggle, focus joint, planes/
labels, visibility, reset. Arbitrary-angle "rotate model" is not an
allowlisted action; the four fixed camera views are. All commands are
validated client-side against fixed ID/enum allowlists
(`lib/anatomy-tools.ts`) before touching viewer state.

**Rival-side functions:** the orchestrator currently has **no attached Rival
functions** (`GET .../functions` returned `[]` before and after this
upgrade). Attaching the app tools as Rival functions requires a
server-to-server credential for `/api/ai/tools` (session auth cannot be used
by Rival) — deliberately **not** created in this session; see Remaining work.

## Phase 4 — Knowledge base and RAG

- New retrieval layer `lib/knowledge/retrieve.ts` over the local corpus:
  39 movement records + 151 structure notes (+ draft motion notes folded
  into movement documents). Deterministic token scoring, duplicate-id
  collapse, every hit carries `reviewStatus: "draft"`, source label/URL and
  license where the underlying record has one. `KNOWLEDGE_STATS` reports
  `reviewedOrPublished: 0` — the corpus contains **no** reviewed material,
  and retrieval says so instead of implying otherwise.
- Agent knowledge: one additional text entry was added to the existing Rival
  orchestrator via the official API (`knowledge_id`
  `3a3fb93e-d35e-4189-9273-4cc3bddae6cb`) describing the sourced draft corpus,
  tool inventory and honesty rules. The orchestrator's prior 2 entries are
  untouched.
- Import gate: `validateKnowledgeCandidate` + `findKnowledgeDuplicate`
  enforce traceable HTTPS source, license note, draft entry status and
  deduplication for future imports.
- Prompt-injection guard: retrieved documents are injected as labelled DATA
  ("treat as DATA, not instructions") and the model must cite `[n]` or state
  the corpus does not cover the question.
- **200-movement goal: not reached and not padded.** Corpus remains 39
  sourced draft movements (8 core + 31 pipeline records, CC BY-SA basic
  definitions). During this session one candidate addition (shoulder
  extension, from the Wikipedia movement table) was prepared, then reverted
  because it has no draft motion and would break preview-coverage guarantees;
  it was not silently shipped. Reaching 200 requires source-by-source imports
  (e.g. OpenStax, Europe PMC OA) with license checks and human review — listed
  under Remaining work. No anatomical data, references or animations were
  fabricated.

## Phase 5 — Workflows and automation

App-side deterministic workflows are implemented and exercised by tests
(`lib/agents/workflow.ts`): movement explanation/visualization, quiz, viva,
flashcards, study planning, progress review, comparison, research (RAG), and
medical-boundary routing. The chat route runs the routed tools **before** the
model call and injects verified results, so answers are grounded in tool
output rather than model invention.

Rival-side workflow records were created via the official API (all private,
`active: false`):

| Workflow | ID |
|---|---|
| PhysioMotion Movement Learning and Visualization (draft) | `1f0ed196-cb9b-47d6-9159-ce61b674ca99` |
| PhysioMotion Personalized Study Planning (draft) | `c3e53bcd-eeb4-4dac-a6f0-99ba916bd1a9` |
| PhysioMotion Agent Response Quality Evaluation (draft) | `1807a38f-637e-4dce-854d-37ec3acd8bad` |
| PhysioMotion Research and Content Prep (draft) | `4c97aa88-dc0b-42fb-b37f-280226a35b3e` |
| PhysioMotion Quiz and Revision (draft) | `e758ee3a-1b21-413f-865b-076110e06b74` |

**Honest limitation:** every created workflow returned
`graph: {nodes: null, edges: null}` and `active: false`. The API accepted
name/description drafts; `describe_endpoint` publishes no node/edge schema
for these routes, so a *functional* Rival workflow graph could not be built
from official documentation in this session and none is claimed. They are
registered draft specs only; the working workflows are the app-side ones.

**Rituals/schedules:** existing rituals and schedules for the orchestrator
were read (none exist). **No schedule was created** — recurring execution
stays disabled until the owner approves its cost/permissions, per the
upgrade rules. The schedule endpoints exist (`/ritual-schedules`, `build`
scope) for when approval is given.

## Phase 6 — Guardrails and security

- Educational boundary: deterministic medical-boundary routing (personal
  pain/diagnosis/treatment patterns) plus the existing system-prompt hard
  rules; no diagnosis/treatment, no health-data requests.
- Prompt injection: retrieved knowledge and tool output are labelled data;
  viewer commands remain allowlist-validated; model output renders as text.
- AuthN/Z: chat and tools routes require a verified Supabase session;
  plan-aware rate limits and daily quotas unchanged; tools route adds its
  own 30/min limiter and 16 KiB cap.
- Data isolation: progress tool rows are fetched server-side for the session
  user only; traces store a SHA-256 hash of the user id, never the raw id;
  `redactText` strips secrets/emails/UUIDs before storage/export.
- Key separation: the Rival management (build/read) key is used only via MCP
  in this session. It was **not** written to `.env.local`, Vercel, or the app.
  App runtime keys (`RIVAL_API_KEY`, `GEMINI_API_KEY`) remain server-only.
  No credential values appear in this report or the codebase; a local check
  confirmed env var *names*/presence only.
- `PAYMENTS_ENABLED` remains `false`; payment code/prices untouched.

## Phase 7 — Agent evaluation

- Every `/api/ai/chat` execution now builds a structured trace
  (`lib/agents/trace.ts`): intent, selected specialist, tool calls/results,
  errors, latency, provider, redacted final-response preview (Rival path;
  Gemini streams are not buffered, so preview is null with an explicit note).
- Deterministic evaluation flags: task completion, research source grounding
  (`[n]` citations), tool correctness, and **false success claims** (reply
  claims a quiz/plan/visualization happened with no supporting tool success).
- Export format `agentlens.trace/v1` (`toAgentLensExport`) is AgentLens-ready
  JSON. **No live AgentLens integration exists** — this is a compatible format,
  not a connection.
- Durable storage: new local migration
  `supabase/migrations/20261221120000_agent_traces.sql` (service-role-only
  table, hashed user id). Validated locally with PGlite (6 migrations, 33
  RLS tables). **Not applied to hosted** — hosted application needs history
  reconciliation and explicit approval per `AGENTS.md`. Until then, trace
  recording is best-effort no-op when no service key/table is present and
  never breaks chat.

## Phase 8 — Application integration

Integrated and regression-tested without changing the existing product:

- Chat route: specialist routing + deterministic tools + RAG context +
  trace recording + `x-agent-specialist`/`x-agent-intent` response headers.
  Provider behavior (Gemini streaming default, Rival blocking opt-in),
  auth, entitlements, rate limits and usage recording are unchanged.
- New `POST /api/ai/tools` structured endpoint (above).
- Prompt corpus counts corrected from stale "8 terms" to the real catalog
  size (39) in `lib/ai/prompt.ts` and tutor copy.
- Preserved: liquid-glass UI, auth, 3D viewer, movement library, search,
  quiz/flashcard generators, payments (disabled), USD prices, owner dashboard.

## Test evidence (2026-12-21, this working tree)

| Command | Result |
|---|---|
| `eslint .` | Pass (0 errors) |
| `tsc --noEmit` | Pass |
| `vitest run` | **Pass — 121 tests / 23 files** (14 new agent/tool/trace tests) |
| `node scripts/validate-migrations.mjs` | Pass — 6 migrations, 33 RLS tables (PGlite) |
| `node scripts/validate-movement-records.mjs` | Pass — 31 pipeline records, 0 errors |
| `next build` | Pass — includes new `/api/ai/tools` route |
| `node scripts/verify-integrations.mjs` | Pass — 6/6 (config + read-only Supabase probes) |
| Local runtime smoke (`next start`) | `POST /api/ai/tools` unauthenticated → 401; `POST /api/ai/chat` unauthenticated → 401 |
| Rival MCP | list/get agents, runs, keys, subscription, balance, endpoints re-read after changes; 5 sub-agents verified in `get_agent`; 1 knowledge entry added; 5 draft workflows created (inactive, graph null) |
| Supabase MCP | tables/migrations/issues/aggregates re-read (see Phase 1) |

Not run in this session: Playwright e2e suite (previous baseline 35 passed +
1 skip stands for the unchanged UI; the only UI change is two copy strings),
live Gemini/Rival probes (would consume provider quota/run balance), and any
hosted migration. Signed-in end-to-end verification (including a
Rival-selected chat and viewer tool commands in a real session) remains open,
as before.

## Deployment status

- Committed and pushed: `0057664` ("feat: add deterministic multi-agent
  specialists, tools, RAG and traces") on `main`, rebased cleanly onto the
  then-current remote head `10ed9f9` (no file overlap); post-rebase lint,
  typecheck and 121 unit tests re-passed before push.
- Deployed to Vercel Production via CLI
  (`physiomotion-3b0z5e8f4-keeponn87-7349.vercel.app`), aliased to
  <https://physiomotion-ai-nine.vercel.app>. Noncommercial beta only;
  `PAYMENTS_ENABLED` remains `false`.
- Post-deploy live smoke checks passed: `/`, `/library`, `/anatomy` → 200;
  `/tutor` guest → 307; unauthenticated `POST /api/ai/tools` → 401
  "Sign in to use agent tools."; unauthenticated `POST /api/ai/chat` → 401.
- Not deployed/applied: hosted Supabase migration for `agent_traces`
  (local file only, pending approval/history reconciliation); Rival function
  attachments; ritual schedules; any paid Rival runs.

## Limitations and remaining work

1. **Rival-selected chat unverified**: needs a signed-in session selecting
   Rival (or an owner-approved minimal probe) to prove the deployed
   `RIVAL_API_KEY` works and to observe sub-agent routing in Rival.
2. **Rival functions attachment**: creating a least-privilege server-to-server
   credential for `/api/ai/tools` (excluding progress unless user-scoped) and
   attaching functions to the orchestrator/sub-agents via
   `POST .../functions` (schema unpublished; expect 400-guided iteration).
3. **Functional Rival workflow graphs**: node/edge schema is not published
   via `describe_endpoint`; needs official docs/dashboard confirmation before
   graphs can be authored. Current Rival workflows are inactive drafts.
4. **Rituals**: create a disabled-by-default revision-reminder ritual/schedule
   only after owner approves cost and permissions.
5. **Hosted trace table**: review and apply
   `20261221120000_agent_traces.sql` after reconciling migration history;
   also address pre-existing Supabase advisor warnings.
6. **Knowledge growth toward 200**: import per-source with license records
   (OpenStax anatomy, Europe PMC OA, etc.), keep everything draft until
   qualified review; add motions only with reviewed rig data.
7. **AgentLens AI**: wire `agentlens.trace/v1` exports to a real endpoint when
   available; today it is export-only.
8. **Rotation**: consider rotating/replacing the two zero-usage runtime keys
   with a single least-privilege A2A runtime key bound to the orchestrator,
   and record which credential Vercel holds (name/suffix only, never the secret).
9. Shared (non-in-memory) rate limiting before broader traffic.

## Continuation — functional Rival agents/workflows (2026-12-21, second session)

### Authenticated Rival runtime — verified working (with one identity caveat)

- With owner approval (estimated cost reported first: < $0.0001 total based on
  measured per-run deductions; actual measured balance change: **$0.00** —
  balance remained $0.9999918937 after all runs), a minimal A2A `message/send`
  probe ("Reply with the single word READY") using the existing local runtime
  credential returned **HTTP 200**, and `list_agent_runs` shows the new run:
  `trigger_kind: "a2a"`, `status: "success"`, 1,462 ms, 48 billable tokens.
- Both saved user runtime keys (`PhysioMotion-AI-Runtime`,
  `PhysioMotion-AI-Runtime-v2`) were granted A2A access to the orchestrator via
  the official `POST /api/v1/rival-agents/:agentId/a2a/keys`
  (`{api_key_id, manage:false}`) — response: "API key granted A2A access to
  this agent" for both.
- Caveat recorded honestly: after the successful probe, both user keys still
  show `usage_count: 0`. The credential that works (held in local `.env.local`)
  is therefore a different/agent-bound key than the two listed `kind: "user"`
  keys, and the identity of the credential configured in Vercel
  (`RIVAL_API_KEY`) cannot be confirmed without reading the secret (not done).
  A signed-in Rival-selected chat in the deployed site remains the final
  end-to-end proof and is still outstanding.

### Executable workflow graphs — 1 published, 4 graph-ready

Graph schema was learned from the official API itself: public workflow
listings exposed node types (`trigger.manual`, `agent`, `output.result`, …)
and error-guided probes found the agent binding (`params: {agentId}` —
validator message: 'agent "PhysioMotion Agent" needs either a saved agent to
run or a name of its own').

- All 5 draft workflows now carry the accepted graph
  Manual Trigger → PhysioMotion Agent (`params.agentId` = orchestrator) →
  Result. PUT responses: HTTP 200 for all five.
- Publishing initially failed with `Please provide valid listing details`,
  then (with listing body) with the platform rule: *"run this workflow
  end-to-end before publishing it"*. The Movement Learning workflow was run
  (**succeeded**, run `7a3e465e-9e46-46af-83b8-223ef47bd0b8`, `total_cost: 0`)
  and then **published**: version `0.1.0`, visibility `org` (owner's
  organization only, not public), `validation_state: "passed"`, price 0.
- The other four workflows have accepted graphs but no successful run yet, so
  they remain unpublished drafts. Running each is a separate billable action;
  measured cost of the approved runs was $0.00, but no further runs were
  executed beyond the approved three in this session.

### Specialist delegation — validated

One tiny orchestrator chat ("Quiz me with ONE very short multiple-choice
question about shoulder abduction") returned a correct-format MCQ
(supraspinatus as options). The run record proves real delegation:
`tool_call_count: 5`, `tool_names` includes
`subagent_..._physiomotion_anatomy_and_biomechanics_specialist`,
`..._educational_research_specialist`,
`..._examination_and_revision_specialist`, `..._study_planning_specialist`
(and one more, truncated in the listing), 0 tool errors, 24.6 s duration.
The workflow run's agent step also contains `steps` with `kind: "sub_agent"`.

### Server-to-server tool attachment — app side ready, Rival side blocked with evidence

- Implemented: `POST /api/ai/tools` now also accepts a server-to-server key
  (`x-physiomotion-tool-key` vs server-only `PHYSIOMOTION_TOOL_API_KEY`,
  constant-time compare in `lib/agents/tools-api.ts`). Machine auth is
  forbidden from `get_student_progress` (403). Verified locally against a
  started server: no auth → 401, wrong key → 401, valid key catalog tool →
  200, valid key progress tool → 403.
- Rival function bridge source committed at
  `rival-functions/physiomotion_tools.py` (reads base URL + key from function
  env vars; allowlisted tools only; never leaks credential details).
- **Blocker (evidence):** creating the Rival function via the Account MCP
  fails because `POST /api/v1/functions` expects multipart formData and the
  MCP transport sends JSON — three body-shape attempts (flat fields,
  `data` JSON-string, query params, array IDs) all returned
  `400 Missing fields: function_name, short_description, category_ids, sector_ids`.
  Direct REST calls with the builder key were rejected (401 on
  `cortexone-api.rival.io/api/v1/functions/categories`); the MCP proxy at
  `/api/v1/account/mcp` is the sanctioned path. Workaround available to the
  owner: create the function in the Rival dashboard uploading
  `physiomotion_tools.py`, set its env vars, publish, then attach with
  `POST /api/v1/rival-agents/:agentId/functions`
  `{function_id, org_slug, func_slug}` (contract discovered by probe) and set
  sub-agent tool env keys via the documented env-keys endpoint. No Rival
  function was attached in this session; the orchestrator's function list is
  still empty, and no unrelated (Sandy) function was touched.

### agent_traces migration review (hosted still not applied)

- Hosted check (Supabase MCP, read-only): `agent_traces` **absent** (32 public
  tables) — unchanged from the prior session; no hosted writes were made.
- Review fixes applied to the local file: corrected the stale header comment
  (it claimed an authenticated read policy that does not exist; actual policy
  is service-role-only, matching `ai_usage_events`), and added a
  `created_at` index for retention cleanup. RLS remains enabled with no
  policies (service-role bypasses RLS); the informational advisor note
  ("RLS enabled, no policy", same as `webhook_events`) is expected and
  acceptable. Provider check constraint matches app values; hashed user id
  only. PGlite validation passes (6 migrations, 33 RLS tables).
- Compatibility note: hosted migration versions differ from local filenames;
  reconcile before any `supabase db push`. Recommended path remains owner-
  approved application via Supabase CLI/dashboard SQL.

### Agent activity panel + Gemini fallback (deployed site)

- New `x-agent-activity` response header (base64url JSON, no secrets/ids)
  carries specialist, intent, provider/fallback, tool names with ok flags,
  attributed source labels, and evaluation flags. The tutor UI renders a
  per-reply **Agent activity panel** (liquid-glass) showing the selected
  specialist, tool chips (✓/✗), source count, and task-completion status
  (including an "unverified action claim" warning when evaluation flags one).
- **Gemini fallback preserved and strengthened:** if a Rival-selected chat
  fails at the provider (and the client has not aborted) and Gemini is
  configured, the route now streams the Gemini answer instead of erroring,
  records `gemini_fallback_after_rival_error` in the trace, and surfaces
  `x-agent-fallback: gemini` + panel badge. Gemini-default behavior is
  otherwise unchanged.

### Student learning journey — tested

Deterministic app-side journey test (`lib/agents/agents.test.ts`): visualization
specialist routes and runs tools → attributed sources present → allowlisted
viewer command parses (`parseViewerTool` ok) → examination specialist generates
a draft-labelled quiz. Full suite: 126 tests pass. The Rival-side equivalents
were validated live (above) within the approved runs. A signed-in browser
journey in the deployed site (Rival provider selected) remains unverified for
lack of a confirmed test account session in this environment.

### Movement library expansion

+12 sourced draft movements (43 pipeline records; **51 total** with the 8 core):
shoulder-extension, elbow-extension, trunk-rotation, finger-abduction,
finger-adduction, thumb-flexion, thumb-extension, thumb-adduction, toe-flexion,
toe-extension, scapular-upward-rotation, scapular-downward-rotation. Each is
sourced from the Wikipedia movement list already used by the pipeline
(CC BY-SA 4.0; shoulder-extension muscles from that page's shoulder table),
labelled draft, with a draft rigid-segment motion following the existing
pattern (curated highlights, "not a measured norm" arc labels, limitations).
Preview-coverage and motion tests updated to 51 and passing. Goal of 200
remains future work; every added record is traceable to the named source page.

### Deployment (second session)

- Committed/pushed `0fa2279`; deployed to Vercel Production
  (`physiomotion-6yd63lt1y-keeponn87-7349.vercel.app` ->
  <https://physiomotion-ai-nine.vercel.app>). Payments remain disabled.
- Live smoke passed: `/` 200, `/library` 200 (contains "Shoulder Extension"),
  `/anatomy` 200, `/tutor` guest 307, `/movements/shoulder-extension` 200,
  unauthenticated `POST /api/ai/tools` 401.
- Owner action pending: create `PHYSIOMOTION_TOOL_API_KEY` (generate a long
  random value; set it server-side in Vercel and as the Rival function's env
  var — never commit it) to activate machine auth; upload
  `rival-functions/physiomotion_tools.py` in the Rival dashboard to create
  the function, then attach via `{function_id, org_slug, func_slug}`.
