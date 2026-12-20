# PhysioMotion AI

An interactive physiotherapy movement learning prototype with a premium
liquid-glass study studio. It combines 8 clearly labeled draft movement terms,
movement-specific draft illustrations rendered on a **real licensed human
anatomy atlas** (Z-Anatomy / BodyParts3D, 151 structures; CC BY-SA 4.0), a 3D
anatomy lab, an AI study partner that can drive the viewer with validated
tools, Supabase Auth, study planning, flashcards, learning-progress tracking,
and honest placeholder pages for planned quizzes/viva practice.

**Live educational prototype:** <https://physiomotion-ai-nine.vercel.app>

> Educational software only — not medical advice, diagnosis, or treatment.
> Anatomy geometry is licensed from Z-Anatomy / BodyParts3D (CC BY-SA 4.0);
> all movement content, descriptions, muscle-role mappings and motion arcs
> are unreviewed drafts. Motion arcs are rigid-segment illustrations, not
> measured ranges of motion or clinically validated animations.

## Preview

![PhysioMotion AI home screen](docs/screenshot-home.png)

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Next.js App Router UI] --> V[3D viewer - React Three Fiber]
    UI --> LIB[Movement library and study tools]
    UI --> SB[(Supabase Auth + RLS)]
  end
  UI -->|/api/ai/chat| AI[AI study partner route]
  AI -->|allowlisted tools| V
  AI --> G[Gemini API]
  AI -. optional .-> R[Rival A2A agent]
  subgraph Server
    AI
    WH[Payment webhook - test mode only]
  end
  WH --> DB[(Supabase Postgres)]
  SB --> DB
```

## What is in the app

- **Premium liquid-glass design system:** full-app light and coordinated
  dark-navy theme, glass panels, flowing gradients, cursor-responsive tilt
  cards (pointer-fine devices only), CSS page transitions, reduced-motion and
  touch fallbacks, floating collapsible navigation dock with mobile drawer,
  accessible focus states and skip link, loading/error/not-found states.
- **Overview (`/`):** spacious greeting, licensed anatomy hero viewer,
  movement-of-the-day, AI study partner entry, continue-learning and study
  progress summary.
- **Movement library (`/library`) and detail (`/movements/[slug]`):** search
  by technical name, region or everyday synonym; movement-specific 3D
  anatomical viewer with playback, scrubbing, camera views, compare mode,
  labels/planes, mode switching, structure selection and draft notices.
- **3D anatomy lab (`/anatomy`):** immersive central viewer, structure browser
  with search across 151 structures, modes (skeleton, muscles, body surface,
  bones + muscles, X-ray layers, isolate one, joint focus), joint presets,
  camera/playback/comparison controls, planes/axes, hide/show, fullscreen,
  source/license details and honest limitations.
- **AI study partner (`/tutor`):** streaming chat workspace, provider
  availability indicators (Gemini / CortexOne Rival configuration status),
  movement context, quick viewer actions and a validated `[[viewer:{...}]]`
  tool protocol that lets assistant replies switch modes/views, highlight
  muscles, select structures, focus joints and load/compare draft motions.
- **Practice tools:** study planner (`/study`), flashcards (`/flashcards`),
  learning progress (`/progress`) and account settings (`/account`) with
  Supabase session auth and RLS-scoped persistence; learning activity events
  recorded from movement/anatomy use.
- **Quizzes & viva practice (`/quiz-viva`):** linked as "Soon" in navigation
  and clearly states the feature is not implemented yet.

## Local development

Requirements: Node.js 20.9+ (verified on 26.15.0) and npm.

```bash
npm install
cp .env.example .env.local
# Fill .env.local with your own project credentials; never commit it.
npm run dev
```

Open <http://127.0.0.1:3107>. Guest browsing, the anatomy lab and draft
movement viewer work without credentials; auth, practice tools and the AI
study partner require configured Supabase and provider credentials (otherwise
those routes/actions cannot complete).

Environment variables (placeholders in `.env.example`):

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Supabase
  public project config (RLS still applies).
- `NEXT_PUBLIC_SITE_URL` (optional) — canonical URL for auth email redirects;
  otherwise derived from the request host.
- `GEMINI_API_KEY` (server-only), `GEMINI_MODEL` (optional, default
  `gemini-3.5-flash-lite`).
- `RIVAL_AGENT_URL`, `RIVAL_API_KEY` (server-only; host must be
  `cortexone-api.rival.io`).

## Quality checks

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run db:validate
npm run build
npm audit
npm run verify:integrations               # config + read-only Supabase/Auth/RLS probes
npm run verify:integrations -- --live     # + minimal live Gemini and Rival calls
```

Playwright runs a project-owned Next dev server on `127.0.0.1:3107` and does
not reuse any existing local service. The migration validator applies local
SQL to a disposable PGlite database; a full Supabase CLI stack requires
Docker. `verify:integrations` never prints secret values and performs no
writes. Live AI probes consume minimal provider requests and are optional.

## Rebuilding the anatomy asset

The pipeline and provenance are documented in
[`scripts/anatomy/README.md`](scripts/anatomy/README.md). The source
`Startup.blend` is not committed; building requires the external Z-Anatomy
source file and Blender 5.3.1.

## Project documents

- [Morning report](MORNING_REPORT.md) — deployment, counts, costs/limits, blockers
- [Project status](PROJECT_STATUS.md)
- [Architecture](ARCHITECTURE.md)
- [Data sources and import policy](DATA_SOURCES.md)
- [Asset licensing](ASSET_LICENSES.md)
- [Rival integration status](RIVAL_INTEGRATION.md)
- [Security](SECURITY.md)
- [Deployment](DEPLOYMENT.md)
- [Test report](TEST_REPORT.md)
- [Supabase local workflow and hosted history notes](supabase/README.md)

## Current limits

- Hosted Supabase has the 3 migrations applied (27/27 tables with RLS) but 0
  rows of application/auth data.
- Signed-in flows are implemented but **not yet verified end-to-end** against
  hosted Supabase because email confirmation is enabled and no confirmed test
  account was available; signed-in pages could not be visually inspected in a
  browser session.
- Production auth email redirect URLs still need to be added/verified in
  Supabase Auth settings.
- The AI study partner is live-verified at the provider contract level
  (minimal Gemini + Rival probes returned `READY`); authenticated
  `/api/ai/chat` calls (including viewer tool commands) are not yet
  browser-verified with a signed-in session. Provider availability indicators
  show server key configuration, not a live health check.
- Chat transcripts are session-only; message persistence is not implemented
  (requires a service-role credential, not configured).
- Rate limiting is in-memory per instance and resets on cold start; use a
  shared store/firewall before real traffic.
- Anatomy asset and all 8 draft terms/illustrations remain content-unreviewed
  and not clinically validated; quizzes & viva practice are not implemented.
