# Test report

_Last updated: 2026-12-18_

## Latest verified commands

| Command | Result | Notes |
|---|---|---|
| `npm run lint` | Pass | ESLint + Next Core Web Vitals. ESLint 10 runs; upstream plugin peer metadata still emits npm warnings during install. |
| `npm run typecheck` | Pass | TypeScript strict check, including application and browser tests. |
| `npm test` | Pass | 5 unit tests for draft state and movement search. |
| `npm run test:e2e` | Pass | 17 passed, 1 intentionally skipped (desktop-only project skips mobile-navigation-only test). Chromium desktop and Pixel 7 mobile; dashboard/library light/dark high-impact Axe scans; search, detail, viewer controls and mobile nav. |
| `npm run db:validate` | Pass | PGlite applied the local migration; 27 public tables all have RLS; public/student/admin, cross-user, answer-key, score-setting and assistant-message boundaries passed. This is not a full Supabase stack test. |
| `npm run build` | Pass | Next.js 16.5.3 production build; dashboard, library and eight static movement detail routes generated. |
| `npm audit` | Pass | 0 vulnerabilities reported after dependency installation. |

## Browser test isolation

The first Playwright attempt reused port 3000, which already hosted another local site. Playwright was changed to run this project only on `127.0.0.1:3107` with reuse disabled. The generated artifacts from that mistaken run were deleted; the unrelated process/project was not changed. The isolated browser suite then passed its core flows.

## Environment and coverage limits

- A local `.env.local` exists, is ignored by Git, and was not read or included. Application code does not currently call runtime integrations.
- PGlite uses a disposable PostgreSQL-compatible database with a minimal mocked `auth.uid()`/`auth.users`; it does not replace Supabase local stack, pgTAP, or hosted verification.
- Docker/psql are unavailable, so no full local Supabase stack test was run.
- No real Supabase Auth, Data API, Rival, AI model, or storage integration has been called by application code.
- No clinical content or animation validation is claimed.
- R3F emits an upstream `THREE.Clock` deprecation warning with the current published compatible package versions; viewer functionality and tests pass.
