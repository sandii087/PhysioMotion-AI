# Deployment readiness

## Current status

- Private GitHub repository: `sandii087/PhysioMotion-AI`, branch `main`, latest pushed checkpoint `024d793`.
- Vercel Hobby project `physiomotion-ai` created and linked locally with the Next.js preset and Node.js 26.x.
- **No deployment exists.** Vercel refused a Preview deployment because it requires the first deployment of a project to be Production. The CLI explicitly reported that the user must approve a Production deployment before retrying with `--prod`; none was made.
- Git-based automatic deployment is not connected. `vercel git connect` failed because the Vercel account needs a GitHub Login Connection first.
- Vercel's local OIDC token stays in ignored `.env.local`; the file was not read, staged, or uploaded. A dry-run confirmed `.env.local` and `.vercel` project state are excluded from deployment files.

## Release readiness

The project currently builds and passes its initial unit, browser, accessibility, migration and dependency checks, but it does not meet the master prompt's definition of a complete production application. It has no real auth, hosted persistence, runtime AI, verified Rival integration, source-verified movement records, or reviewed movement-specific animations. The UI clearly identifies these gaps.

## Release sequence

1. Continue and verify the complete core student flows.
2. For Git-driven preview deployments, the owner must connect GitHub under Vercel **Settings → Authentication**, then connect the private repository to this project.
3. Vercel currently requires an initial Production deployment before its CLI will permit Preview deployments. Do not work around that by making an unapproved production deployment.
4. Review the initial Supabase migration locally and test it with the local Supabase stack when Docker is available. Obtain authorized hosted write access before applying any migration.
5. Obtain explicit platform integration contract and runtime credentials via secure environment configuration; never commit them.
6. Review Vercel Hobby terms/limits for intended use. No paid add-ons or plan changes are enabled.
7. Deploy Production only after product/security readiness criteria are met; verify the URL and record the actual result here.
