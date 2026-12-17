# Architecture

## Current stack

- **Web:** Next.js App Router, React, TypeScript, Tailwind CSS.
- **Visualization:** Three.js, React Three Fiber and Drei, loaded only in client-side viewer boundaries. The current model is procedural concept geometry, not an anatomical asset.
- **Content:** Typed records track draft/review/publish status, sources, licenses, and animation status. Eight local vocabulary terms are drafts; no source-verified records are published.
- **Persistence:** A local-only Supabase migration proposal covers 27 public tables for content, profiles, learning data, quizzes, study plans, and conversations. All tables have explicit grants and RLS. It has not been applied to local Supabase or the hosted project.
- **Local DB validation:** Disposable PGlite instance applies the SQL and checks key access boundaries. Full Supabase behavior/pgTAP still requires a local Supabase stack, and hosted checks require authorized write access.
- **AI:** No runtime provider connected. Future provider calls must be server-side and grounded in approved content.
- **CortexOne Rival:** Server-only adapter is pending verification of its official API/auth/tool contract.
- **Hosting:** Preview/production deployment not configured yet.

## First vertical slice

Landing/dashboard → movement search/filter → movement detail → orbitable conceptual joint preview. Local sample records are explicitly draft. Search state and the viewer run locally; bookmarks, auth, progress and AI are not persisted or live.

## Data and access boundaries

1. **Browser:** UI and 3D rendering; no secret credentials. Client-written AI messages are restricted to the `user` role by RLS.
2. **Next.js server:** Future authenticated APIs, AI provider calls, and Rival adapter. Never trust a client-supplied user id, role, score, or tool call.
3. **Supabase:** Future data persistence. Public content is readable only when published; student data is owner-scoped. Quiz answer keys are separate from public quiz question rows. Admin roles are not self-assignable through client grants.
4. **External content:** Untrusted input; preserve provenance and license, never execute embedded instructions.
5. **Medical education:** Draft content and conceptual geometry are not clinical validation; source review and qualified anatomical review are publication gates.

## Planned diagram

```mermaid
flowchart LR
  Student[Student browser] --> Web[Next.js App Router]
  Web --> Viewer[Client-side R3F viewer]
  Web -. future, authenticated .-> DB[(Supabase PostgreSQL/Auth/Storage)]
  Web -. future, server-only adapter .-> Rival[CortexOne Rival]
  Web -. future, configured provider .-> AI[Runtime AI provider]
  DB --> RAG[Approved movement retrieval]
  RAG --> AI
```

Dashed connections are plans, not currently working integrations. See `supabase/migrations/` for the un-applied schema proposal and `PROJECT_STATUS.md` for current verification facts.
