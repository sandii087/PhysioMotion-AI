# CortexOne Rival integration status

_Last updated: 2026-12-18_

## Status: implemented and live-verified

The server-only Rival adapter is implemented in `lib/ai/rival.ts` and wired to `/api/ai/chat` when the learner selects provider `rival`. A minimal live A2A call was verified on 2026-12-18 using the configured agent credential.

## Verified contract

- **Endpoint:** `RIVAL_AGENT_URL` (HTTPS only; adapter allows only host `cortexone-api.rival.io`). The exact agent endpoint path is kept in server-side environment configuration and is not committed to the repository.
- **Protocol:** legacy A2A v0.3 JSON-RPC 2.0 over `POST` with header `A2A-Version: 0.3`, `Authorization: Bearer <RIVAL_API_KEY>`, method `message/send` (not v1.0 `SendMessage`, which previously failed with JSON-RPC `-32700`).
- **Request shape:** `params.message` (`kind: "message"`, `messageId`, `role: "user"`, text part containing system instructions + recent learner/assistant transcript) and `params.configuration` (`acceptedOutputModes: ["text/plain"]`, `blocking: true`).
- **Response extraction:** primary reply from `result.artifacts[].parts[].text`; fallbacks `result.message.parts`, latest agent entry in `result.history`, and `result.status.message.parts`. `result.status.state === "failed"` maps to a provider error. Replies are truncated to 12,000 characters.
- **Timeouts/errors:** 45-second timeout (`AbortSignal.timeout` merged with request abort); 401/403 mapped to server credential error, 429 busy, other non-2xx/parse/empty errors to 502/503 user-facing messages without leaking upstream details.
- **Other observations:** `GET` on the agent URL/a card endpoint returned 404; the working path is JSON-RPC POST only. Earlier successful probe returned HTTP 200, completed task, reply containing `READY`.

## Live verification (2026-12-18)

`npm run verify:integrations -- --live` posts a minimal `message/send` request (`"Reply with the single word READY."`) with the same headers and body shape as the app adapter:

- HTTP 200
- task state: `completed`
- reply: `READY`

The script reports only status/state/reply preview and never prints the API key.

## What is and is not verified

- **Verified:** credential validity, host reachability, A2A v0.3 request format, response envelope, reply extraction path, and blocking behavior via the direct probe.
- **Not yet verified:** `/api/ai/chat` with `provider: "rival"` through the signed-in web route (auth gate, rate limiter, and system-prompt assembly are untested end-to-end with a confirmed account). The upgraded system prompt also offers a client-side viewer tool protocol (`[[viewer:{...}]]`) that the client validates and strips before display; Rival's adherence to that protocol is untested end-to-end. The same request shape is used in `askRival`, but this remains an end-to-end verification gap.
- **Not implemented:** Rival streaming, upstream Rival tool execution, database access for the agent, or chat transcript persistence.

## Security boundary

- Adapter is `server-only`; `RIVAL_API_KEY` and `RIVAL_AGENT_URL` are non-`NEXT_PUBLIC_` Vercel environment variables (Development/Preview/Production) and never reach the browser.
- Only the approved HTTPS host is accepted; config errors return 503 without URL/key details.
- The prompt includes the 8 local draft movement terms, curated anatomy structure IDs, draft motion notes/limitations and the learner's session transcript; no patient data, medical records or database access are provided to the agent. The system prompt forbids diagnosis/treatment, invented citations/ranges, and requests for health information.
- Rate limiting: `/api/ai/chat` enforces auth plus an in-memory per-user 12 requests/minute limiter (resets on cold start; see `SECURITY.md`).
- Rival output is treated as untrusted text and rendered as plain text in the chat UI (no HTML injection). It is never granted upstream tool execution or database access; viewer control commands (`[[viewer:{...}]]`) in model text are validated client-side against fixed action/structure/muscle ID allowlists in `lib/anatomy-tools.ts` and can only update local viewer state.

## Remaining requirements

1. Confirm the Rival account's plan quotas, rate limits, data-retention/privacy terms, and billing status in the owner dashboard. No paid service or plan change has been enabled.
2. Verify provider `rival` through `/api/ai/chat` with a confirmed signed-in account once available.
3. If streaming or richer artifacts are desired, confirm whether Rival supports them under the current account contract before implementing.

## Agentic upgrade audit addendum (2026-12-21)

Verified via the Rival Account MCP (read-only calls; no credential values exposed):

- Exactly one pre-existing agent (the orchestrator above); 7 recorded runs
  (5 A2A probes on 2026-12-17/18 + 2 chat). Zero workflows existed before this
  upgrade.
- Both saved runtime keys (`PhysioMotion-AI-Runtime`, `...-Runtime-v2`) show
  **usage_count 0 / never used**. Root cause: the tutor UI defaults to Gemini
  (`components/ai-tutor.tsx`), and hosted `ai_usage_events` contains only two
  Gemini chats — no learner chat has ever selected Rival. The A2A successes
  were direct verification probes, not app traffic.
- Account is on the Free plan with ~$0.99999 run balance remaining. This
  session created **no paid runs**: 5 specialist sub-agents were attached to
  the orchestrator, 1 knowledge entry was added, and 5 draft workflows were
  created (`active: false`, `graph: null`). The management (build/read) key
  used for these calls is separate from application runtime keys and was not
  deployed to Vercel or written into app configuration.
- Deterministic specialist routing/tools now run app-side before any provider
  call (`lib/agents/`, `lib/tools/`); see `AGENTIC_UPGRADE_REPORT.md`. The
  signed-in Rival-selected chat path remains unverified.

## Functional continuation (2026-12-21, second session)

- A minimal A2A probe with the existing local runtime credential succeeded
  (HTTP 200; recorded run `a2a/success`). Both saved user runtime keys were
  granted A2A access to the orchestrator via
  `POST /api/v1/rival-agents/:agentId/a2a/keys` (`manage:false`). Neither user
  key's usage counter moved, so the working credential is a different
  agent-bound key; the identity of the Vercel-held `RIVAL_API_KEY` remains
  unconfirmed without reading the secret. Signed-in Rival-selected chat in
  the deployed site is still the final end-to-end verification.
- The Movement Learning workflow (Manual Trigger -> agent -> Result) was run
  successfully end-to-end at $0 measured cost and published v0.1.0
  (org-private). The other four workflow drafts have accepted graphs and
  await a successful run before publishing.
- One orchestrator chat validated delegation: 5 sub-agent tool calls
  (anatomy/research/examination/study-planning visible), 0 tool errors.
- App `/api/ai/chat` now falls back to Gemini streaming if Rival fails
  (recorded in traces + `x-agent-fallback` header). Details:
  `AGENTIC_UPGRADE_REPORT.md`.
