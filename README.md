# PhysioMotion AI

An interactive physiotherapy movement learning prototype. It combines 8 clearly labeled draft movement terms, movement-specific conceptual 3D joint sketches, Supabase Auth, study planning, flashcards, learning-activity tracking, and a live AI study partner (Google Gemini streaming or CortexOne Rival A2A).

**Live educational prototype:** <https://physiomotion-ai-nine.vercel.app>

> Educational software only — not medical advice, diagnosis, or treatment. All movement content is draft and unreviewed; conceptual geometry is not an anatomical model or measured range of motion.

## Local development

Requirements: Node.js 20.9+ (verified on 26.15.0) and npm.

```bash
npm install
cp .env.example .env.local
# Fill .env.local with your own project credentials; never commit it.
npm run dev
```

Open <http://127.0.0.1:3107>. Guest browsing and the conceptual viewer work without credentials; auth, practice tools, and the AI study partner require configured Supabase and provider credentials (otherwise those routes/actions cannot complete).

Environment variables (placeholders in `.env.example`):

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Supabase public project config (RLS still applies).
- `NEXT_PUBLIC_SITE_URL` (optional) — canonical URL for auth email redirects; otherwise derived from the request host.
- `GEMINI_API_KEY` (server-only), `GEMINI_MODEL` (optional, default `gemini-3.5-flash-lite`).
- `RIVAL_AGENT_URL`, `RIVAL_API_KEY` (server-only; host must be `cortexone-api.rival.io`).

## Quality checks

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run db:validate
npm run build
npm audit
npm run verify:integrations        # config + read-only Supabase/Auth/RLS probes
npm run verify:integrations -- --live   # + minimal live Gemini and Rival calls
```

Playwright runs a project-owned Next dev server on `127.0.0.1:3107` and does not reuse any existing local service. The migration validator applies local SQL to a disposable PGlite database; a full Supabase CLI stack requires Docker. `verify:integrations` never prints secret values and performs no writes.

## Project documents

- [Morning report](MORNING_REPORT.md) — deployment, integration results, counts, costs/limits, blockers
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

- Hosted Supabase has the 3 migrations applied (27/27 tables with RLS) but 0 rows of application/auth data.
- Signed-in flows are implemented but **not yet verified end-to-end** against hosted Supabase because email confirmation is enabled and no confirmed test account was available.
- Production auth email redirect URLs still need to be added/verified in Supabase Auth settings.
- The AI study partner is live-verified at the provider contract level (minimal Gemini + Rival calls returned `READY`); authenticated `/api/ai/chat` calls are not yet browser-verified.
- Chat transcripts are session-only; message persistence is not implemented (requires a service-role credential, not configured).
- Rate limiting is in-memory per instance and resets on cold start; use a shared store/firewall before real traffic.
- No source-verified/published terms, no reviewed animations, and no imported anatomy assets. Content remains draft until source/license and qualified review.
