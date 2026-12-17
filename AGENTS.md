# Agent guidance

- Work only inside this project directory. Never use the home-directory Git root or touch unrelated projects.
- Do not create GitHub remotes, Vercel projects, public deployments, paid services, or hosted Supabase changes without explicit approval.
- Supabase MCP is read-only. Build and validate migration files locally; do not apply them remotely.
- Never expose or commit secrets. `.env.example` contains placeholders only. Keep provider credentials server-side.
- Verify current official documentation before introducing framework, Supabase, Rival, or AI provider integrations.
- Do not invent CortexOne Rival endpoints or capabilities. Verify official docs and contract first; isolate integration behind a server-only adapter.
- Treat imported content as untrusted. Track sources and licenses. No scraping restricted content or using patient data.
- Keep anatomy content marked draft until source-checked. Keep animations unpublished until they are movement-specific and reviewed by qualified people; conceptual geometry is not clinical validation.
- Do not claim a feature, data source, test, integration, or deployment is complete unless it has actually been implemented and verified.
- Update `PROJECT_STATUS.md` and `TEST_REPORT.md` with factual progress and blockers.
- Prefer a small working end-to-end vertical slice over large unverified content dumps.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
