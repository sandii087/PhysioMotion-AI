# Architecture

_Last updated: 2026-12-18_

## Current stack

- **Web:** Next.js 16.5.3 App Router, React 19.3.1, TypeScript 5.9, Tailwind
  CSS 4.3.5 (utility bootstrap) plus a custom liquid-glass design system in
  `app/globals.css` (~7,200 lines), lucide-react 1.94.0 icons, no animation
  library (CSS/WAAPI/small rAF loops only).
- **3D visualization:** Three.js 0.187.0, React Three Fiber 9.8.2,
  Drei 10.7.9. The viewer is loaded only in a client-side dynamic boundary.
  - **Asset:** `public/models/anatomy.glb` (5.2 MB, 151 structures, 239,804
    triangles) + `public/models/anatomy-manifest.json`, curated from
    Z-Anatomy / BodyParts3D under CC BY-SA 4.0 (see `ASSET_LICENSES.md`).
  - **Catalog/modes:** `lib/anatomy.ts` parses the manifest into typed
    structures (bone/muscle/ligament/tendon/skin), viewer modes, joint
    presets, browsing groups, query resolution and attribution metadata.
  - **Rig:** `lib/anatomy-rig.ts` defines articulated segment pivots and the
    GLB/source coordinate offset (GLB is centered vertically, source
    coordinates have feet near y=0). `components/anatomy-scene.tsx` builds the
    R3F scene, lifts geometry into source coordinates, adds a lightweight
    custom orbit/zoom controller, camera framing (including narrow-portrait
    pullback), lighting/clipping/planes/axes helpers, mode visibility and
    rigid-segment posing for two comparison figures.
  - **Motions:** `lib/anatomy-motions.ts` maps each of the 8 draft slugs to a
    movement-specific draft illustration (frame labels, joint, plane/axis,
    primary muscle highlights, limitation note, optional compare/opposing
    movement and compare mode `opposing` | `reverse` | `opposite-arc`).
    Angles are presentational draft choices, not measured ranges of motion.
  - **Viewer state:** `lib/anatomy-viewer-state.ts` is a pure reducer for
    mode, selected/hidden/highlighted structures, camera view, planes/labels,
    motion playback/progress/speed, compare mode, joint focus, labels and
    transient status messages.
  - **Viewer UI:** `components/anatomy-viewer.tsx` implements variants
    `compact` (dashboard hero), `detail` (movement page stage-only viewer)
    and `lab` (full workspace with structure browser, advanced settings,
    license/limitations). Includes fullscreen, keyboard-operable controls,
    151-structure browser search, and floating projected labels with simple
    collision nudging.
- **Content:** 8 typed local draft records (`lib/movements.ts`), all
  `contentStatus: "draft"` and `animationStatus: "anatomical-draft"`. No
  source-verified/published records and no DB seed rows.
- **AI:** Server-only `/api/ai/chat` route with auth + 12/min in-memory
  per-user limiter + strict validation. `lib/ai/gemini.ts` streams SSE from
  `gemini-3.5-flash-lite` (server `x-goog-api-key`). `lib/ai/rival.ts` calls
  CortexOne Rival A2A v0.3 `message/send` (server bearer token, blocking
  response). `lib/ai/prompt.ts` grounds prompts in the 8 draft terms, the 151
  curated structure IDs, limitations and the viewer tool protocol.
  `lib/ai/availability.ts` reports whether server credentials are present
  (configuration presence, not a live health check). Chat transcripts stay in
  the browser tab; not persisted.
- **AI viewer tools:** the system prompt documents `[[viewer:{...}]]` blocks.
  Assistant streams are parsed client-side: complete and partially streamed
  command markers are hidden from visible text; `lib/anatomy-tools.ts`
  validates action names, enum values, structure IDs, muscle-only highlights,
  joint IDs, motion slugs and numeric ranges; allowed commands are reduced
  through the viewer reducer and broadcast to anatomy viewers through a
  `CustomEvent` (`VIEWER_TOOL_EVENT`). At most a small allowlist is applied;
  unknown/malformed commands are rejected and reported. The tutor UI includes
  provider availability indicators, suggested prompts, movement context and
  quick viewer actions.
- **Auth:** Supabase Auth via `@supabase/ssr`; cookie session refreshed in
  `proxy.ts`; server helpers in `lib/auth.ts`; Server Actions in
  `app/auth/actions.ts`; pages under `app/login`, `app/register`,
  `app/forgot-password`, `app/reset-password`, `app/auth/callback`.
- **Persistence:** Supabase hosted PostgreSQL with 27 public tables and RLS on
  all 27 (3 applied migrations in `supabase/migrations/`). Implemented tables
  used by the app: `profiles`, `study_plans`, `study_tasks`, `flashcards`,
  `flashcard_reviews`, `learning_events`. All hosted tables are currently
  empty.
- **Practice tools:** Server components fetch session-scoped rows; Server
  Actions validate and mutate rows scoped by `user_id` (`app/study/actions.ts`,
  `app/flashcards/actions.ts`). `POST /api/learning-events` records
  `view`/`animation_play`/`comparison` events with auth, validation, 60/min
  in-memory limiter and 30-minute dedup.
- **Hosting:** Vercel Hobby project `physiomotion-ai`, Production at
  <https://physiomotion-ai-nine.vercel.app>; manual CLI deploys (GitHub
  auto-deploy not connected).
- **Local DB validation:** Disposable PGlite (`npm run db:validate`) applies
  the 3 local migration files and tests key access boundaries. Full local
  Supabase/pgTAP needs Docker, which is unavailable here.
- **Integration probes:** `scripts/verify-integrations.mjs`
  (`npm run verify:integrations`, optional `--live`) checks env presence, Auth
  health, anonymous RLS read behavior, and minimal Gemini/Rival calls without
  printing secrets.

## Routes

| Route | Access | Purpose |
|---|---|---|
| `/` | public | Dashboard: hero anatomy viewer, movement of the day, AI study partner entry, continue learning, study progress |
| `/library`, `/movements/[slug]` | public | Searchable draft movement library; detail page with movement-specific anatomical viewer and notes |
| `/anatomy` | public | 3D anatomy lab workspace, structure browser, source/license/limitations |
| `/quiz-viva` | public | Honest "not implemented yet" placeholder for planned quizzes/viva practice (navigation marks it Soon) |
| `/tutor` | signed-in | AI study partner workspace with provider status and viewer controls |
| `/study`, `/flashcards`, `/progress`, `/account` | signed-in | Study planner, flashcards, learning progress, account settings |
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback` | auth flows | Supabase Auth pages and callback |
| `/api/ai/chat`, `/api/learning-events` | auth required | Streaming AI proxy and learning-activity event recording |
| `loading.tsx`, `error.tsx`, `not-found.tsx` | public | Shared glass-styled loading skeleton, error boundary and 404 state |

## Design system and interaction layer

- **Tokens/theme:** light palette (`#F5FAFB`, `#DDF3F5`, `#087E8B`,
  `#102A43`, `#BCE8DE`, `#FFFFFF`) plus coordinated midnight-ocean dark theme
  via `html[data-theme]`. Fonts use the local/sans stack with an italic serif
  accent for editorial headings.
- **Glass surfaces:** translucent frosted panels, layered inset highlights,
  soft ambient gradients, no neon; high-contrast text meets the WCAG AA checks
  run in Playwright/Axe (light + dark dashboard, library, anatomy lab, auth).
- **Motion:** CSS keyframes/transitions, page-transition fade/rise keyed by
  pathname, hover elevation and gentle click/ripple effects. Heavy 3D stays
  inside the viewer canvas; the scene uses on-demand render invalidation while
  animating/playing and simple projected labels rather than a second 3D pass.
- **Cursor tilt:** `components/interactive-card.tsx` applies gentle
  perspective tilt/parallax/highlight via CSS custom properties on
  `(hover: hover) and (pointer: fine)` devices only, skips touch pointers and
  `prefers-reduced-motion: reduce`, and never transforms WebGL anatomy
  geometry.
- **App shell:** `components/app-shell.tsx` renders the floating left glass
  navigation dock with 9 destinations (Overview, Movement library, 3D anatomy
  lab, AI study partner, Flashcards, Quizzes & viva practice [Soon,
  unavailable], Study planner, Learning progress, Account settings). Desktop
  dock collapses/expands; preference persisted via cookie
  (`physiomotion-nav-collapsed`) and localStorage so SSR renders the right
  initial state. Theme is persisted via cookie (`physiomotion-theme`) and
  localStorage with no flash. Mobile gets a drawer dialog-style navigation;
  Cmd/Ctrl+K routes to the library; protected links show lock states for
  guests; inaccessible-soon item is marked `aria-disabled` and never routes.
- **Accessibility:** semantic headings/landmarks, skip link, visible focus
  rings, 44px+ touch targets, aria-pressed on toggles, sr-only labels for
  icon-only controls, live regions for viewer status/toasts, reduced-motion
  CSS overrides, no hover-only essential features.

## Implemented data flow

```mermaid
flowchart LR
  Student[Student browser] --> Web[Next.js App Router on Vercel]
  Web --> Viewer[Client R3F anatomy viewer + reducer]
  Viewer --> GLB[Licensed anatomy.glb + manifest]
  Web --> Proxy[proxy.ts session refresh + route guards]
  Proxy --> Auth[Supabase Auth]
  Web --> Actions[Server Actions / route handlers]
  Actions --> DB[(Supabase Postgres + RLS)]
  Actions --> Gemini[Gemini streaming API]
  Actions --> Rival[CortexOne Rival A2A v0.3]
  Gemini --> Protocol[AI text + viewer commands]
  Rival --> Protocol
  Protocol --> Validator[Allowlisted viewer tool parser]
  Validator --> Viewer
  Web --> Library[8 local draft movements + 8 draft motions]
```

## Boundaries and trust model

1. **Browser:** UI, forms, client viewer, chat transcript state. Only public
   `NEXT_PUBLIC_SUPABASE_*` config is exposed; provider keys never are. AI
   responses are rendered as plain text; viewer tool commands are untrusted
   input validated against fixed action/ID allowlists before touching viewer
   state.
2. **Next.js server:** Session verification via `auth.getUser()`, route
   protection in `proxy.ts`, Server Actions, `/api/ai/chat` and
   `/api/learning-events`. Never trusts client-supplied user ids, roles or
   scores. Input sizes/types are validated; redirects use `safeNextPath`.
3. **Supabase:** Public content is readable only when `published` (no rows
   yet); owner-scoped tables use RLS and least-privilege grants; anonymous
   reads on private tables are denied. New auth users receive only the
   `student` role via trigger. Quiz answer keys and score/correctness updates
   remain service-role-only. No service-role key is configured for the app.
4. **External AI:** System prompt provides only the 8 draft terms, structure
   IDs/names, limitations and recent conversation; forbids diagnosis/treatment,
   health-data requests, invented citations/ranges and validation claims.
   Rival endpoint is host-allowlisted to `cortexone-api.rival.io`. Provider
   errors are mapped to safe messages. AI output cannot execute code,
   authenticate, access the database or call upstream tools; it can only emit
   viewer commands that pass client-side allowlist validation.
5. **Content/assets:** Licensed anatomy GLB is distributed under CC BY-SA 4.0
   with attribution in `public/licenses/anatomy-license.txt`; draft labels and
   clinically unreviewed notices remain required on every motion view.

## Known limitations / planned work

- Signed-in flows and authenticated AI route calls (including viewer tool
  commands) are not yet verified with a confirmed hosted account.
- Quizzes & viva practice, question banks and grading are not implemented.
- In-memory rate limits are per instance and reset on cold start; shared
  store/WAF is future work.
- Chat history is session-only; server-side persistence would require a
  service-role-only write path.
- No admin UI, account deletion or email change flow.
- Anatomy atlas excludes nerves/vessels/organs/deeper and small hand/foot
  muscles; rigid-segment motion rig does not simulate scapular rhythm,
  soft-tissue deformation, patellar tracking or measured ROM. No clinical
  review has been performed.
- Hosted migration filenames differ from local versions; reconcile before
  using Supabase CLI against hosted.
