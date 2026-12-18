# Architecture

_Last updated: 2026-12-18_

## Current stack

- **Web:** Next.js 16.5.3 App Router, React 19, TypeScript, Tailwind CSS 4 (custom CSS component layer), lucide-react icons.
- **Visualization:** Three.js, React Three Fiber, Drei; loaded only in a client-side dynamic viewer boundary. `lib/movement-motion.ts` maps each of the 8 draft slugs to a procedural schematic joint motion; `components/movement-scene.tsx` animates a primitive figure and highlights the active joint. Not an anatomical model.
- **Content:** 8 typed local draft records (`lib/movements.ts`), all `contentStatus: "draft"` and `animationStatus: "conceptual-only"`. No source-verified/published records and no DB seed rows.
- **Auth:** Supabase Auth via `@supabase/ssr`; cookie session refreshed in `proxy.ts`; server helpers in `lib/auth.ts`; Server Actions in `app/auth/actions.ts`; pages under `app/login`, `app/register`, `app/forgot-password`, `app/reset-password`, `app/auth/callback`.
- **Persistence:** Supabase hosted PostgreSQL with 27 public tables and RLS on all 27 (3 applied migrations in `supabase/migrations/`). Implemented tables used by the app: `profiles`, `study_plans`, `study_tasks`, `flashcards`, `flashcard_reviews`, `learning_events`. All hosted tables are currently empty.
- **Practice tools:** Server components fetch session-scoped rows; Server Actions validate and mutate rows scoped by `user_id` (`app/study/actions.ts`, `app/flashcards/actions.ts`). `POST /api/learning-events` records `view`/`animation_play` events with auth, validation, 60/min in-memory limiter and 30-minute dedup.
- **AI:** Server-only `/api/ai/chat` route with auth + 12/min in-memory per-user limiter + validation. `lib/ai/gemini.ts` streams SSE from `gemini-3.5-flash-lite` (server `x-goog-api-key`). `lib/ai/rival.ts` calls CortexOne Rival A2A v0.3 `message/send` (server bearer token, blocking response). `lib/ai/prompt.ts` grounds the prompt in the 8 draft terms and safety rules. Chat transcripts stay in the browser tab; not persisted.
- **Hosting:** Vercel Hobby project `physiomotion-ai`, Production deployment at <https://physiomotion-ai-nine.vercel.app>; manual CLI deploys (GitHub auto-deploy not connected).
- **Local DB validation:** Disposable PGlite (`npm run db:validate`) applies the 3 local migration files and tests key access boundaries. Full local Supabase/pgTAP needs Docker, which is unavailable here.
- **Integration probes:** `scripts/verify-integrations.mjs` (`npm run verify:integrations`, optional `--live`) checks env presence, Auth health, anonymous RLS read behavior, and minimal Gemini/Rival calls without printing secrets.

## Implemented data flow

```mermaid
flowchart LR
  Student[Student browser] --> Web[Next.js App Router on Vercel]
  Web --> Viewer[Client-side R3F conceptual viewer]
  Web --> Proxy[proxy.ts session refresh + route guards]
  Proxy --> Auth[Supabase Auth]
  Web --> Actions[Server Actions / route handlers]
  Actions --> DB[(Supabase Postgres + RLS)]
  Actions --> Gemini[Gemini streaming API]
  Actions --> Rival[CortexOne Rival A2A v0.3]
  Web --> Library[8 local draft movements]
```

## Boundaries and trust model

1. **Browser:** UI, forms, client viewer, chat transcript state. Only public `NEXT_PUBLIC_SUPABASE_*` config is exposed; provider keys never are. AI responses are rendered as plain text.
2. **Next.js server:** Session verification via `auth.getUser()`, route protection in `proxy.ts`, Server Actions, `/api/ai/chat` and `/api/learning-events`. Never trusts client-supplied user ids, roles, or scores. Input sizes/types are validated; redirects use `safeNextPath`.
3. **Supabase:** Public content is readable only when `published` (no rows yet); owner-scoped tables use RLS and least-privilege grants; anonymous reads on private tables are denied. New auth users receive only the `student` role via trigger. Quiz answer keys and score/correctness updates remain service-role-only. No service-role key is configured for the app.
4. **External AI:** System prompt provides only the 8 draft terms and recent conversation; forbids diagnosis/treatment, health-data requests, invented citations/ranges, and validation claims. Rival endpoint is host-allowlisted to `cortexone-api.rival.io`. Provider errors are mapped to safe messages.
5. **Content:** Draft and conceptual-only labels are required until source/license and qualified review are documented; no third-party assets are bundled.

## Known limitations / planned work

- Signed-in flows and authenticated AI route calls are not yet verified with a confirmed hosted account.
- In-memory rate limits are per instance and reset on cold start; shared store/WAF is future work.
- Chat history is session-only; server-side persistence would require a service-role-only write path.
- No admin UI, account deletion, or email change flow.
- Hosted migration filenames differ from local versions; reconcile before using Supabase CLI against hosted.
