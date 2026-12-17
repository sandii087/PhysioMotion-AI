# Security and privacy baseline

## Current controls

- Keep `.env.local` and credentials out of Git; `.gitignore` protects local env files and common credential artifacts.
- `.env.example` contains placeholders only.
- No runtime provider credentials, auth sessions, student data, or hosted application tables are configured.
- The local-only schema proposal explicitly grants minimum Data API operations, enables RLS on all 27 public tables, limits public reads to published content, and scopes student records to `auth.uid()`.
- Student role assignments have no client write grant. Correct quiz keys are separated from public question records. Students cannot set their own quiz score/correctness or insert assistant/tool chat messages.
- PGlite validation checks public/student/admin and cross-user behavior. This is not a full Supabase/pgTAP test.

## Required before real users or deployment

- Keep provider, Rival and any service-role credentials server-side. Never expose them through `NEXT_PUBLIC_` variables or browser code.
- Complete Supabase Auth/session implementation and pgTAP RLS tests against the local Supabase stack before applying the migration.
- Obtain review and authorization for hosted database writes; current MCP remains read-only.
- Never grant students direct access to other students' conversations, answers, bookmarks, plans, or progress.
- Keep quiz answer keys and grading operations server-only; validate ownership and quiz/question membership.
- Do not use patient records or collect unnecessary sensitive health information.
- Treat AI output and retrieved/imported documents as untrusted; validate tool inputs, restrict tool permissions, and prevent arbitrary code execution.
- Maintain content-source and asset-license records. No item may be labeled clinically validated without documented qualified review.
- Use safe logs that omit tokens, passwords, private prompts and unnecessary health data.
- Run dependency audits and secret scans before remote publication/deployment.
