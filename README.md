# PhysioMotion AI

An interactive physiotherapy movement learning platform under active development. The first milestone is a source-aware movement discovery experience with a clearly labeled conceptual 3D prototype. This is educational software, not medical advice or a substitute for professional care.

## Local development

Requirements: Node.js 20.9+ (verified environment: 26.15.0) and npm.

```bash
npm install
cp -n .env.example .env.local
npm run dev
```

Open <http://127.0.0.1:3107>. No credentials are required for the local UI. Integrations are intentionally not configured; the preview must not be mistaken for live AI, database-backed learning, or clinically validated anatomy.

## Quality checks

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run db:validate
npm run build
npm audit
```

Playwright runs a project-owned Next dev server on port 3107 and does not reuse any existing local service. The migration validator applies local SQL to a disposable PGlite database; a full Supabase CLI test stack requires Docker.

## Project documents

- [Project status](PROJECT_STATUS.md)
- [Architecture](ARCHITECTURE.md)
- [Data sources and import policy](DATA_SOURCES.md)
- [Asset licensing](ASSET_LICENSES.md)
- [Rival integration status](RIVAL_INTEGRATION.md)
- [Security](SECURITY.md)
- [Deployment readiness](DEPLOYMENT.md)
- [Test report](TEST_REPORT.md)
- [Supabase local workflow](supabase/README.md)

## Current limits

The local library contains eight draft terms and no verified records. There are no reviewed animations, auth/session flows, user persistence, runtime AI, verified Rival integration, public GitHub repository, or deployment. See `PROJECT_STATUS.md` for current facts and next steps.
