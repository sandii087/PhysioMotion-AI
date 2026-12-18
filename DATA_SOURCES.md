# Data sources and import policy

_Last updated: 2026-12-18_

## Status

- **Movement records:** 8 locally authored draft terms (`lib/movements.ts`),
  all `contentStatus: "draft"` and `animationStatus: "anatomical-draft"`.
  **0 external movement records imported; 0 source-verified/published records.**
- **Movement-specific illustrations:** 8 draft rigid-segment illustrations
  (`lib/anatomy-motions.ts`) built on the licensed anatomy asset. **0 clinically
  reviewed/validated animations.**
- **Anatomy geometry:** 1 curated derivative of the Z-Anatomy / BodyParts3D
  atlas (CC BY-SA 4.0) with 151 structures and a generated manifest. License,
  attribution, modifications and hashes are recorded in `ASSET_LICENSES.md`
  and `public/licenses/anatomy-license.txt`.
- **Authored study notes:** structure descriptions, joint presets, planes,
  axes, muscle-role mappings and motion limitations in `lib/anatomy.ts`,
  `lib/anatomy-rig.ts` and `lib/anatomy-motions.ts` are locally authored
  **draft** education copy. They are not imported from a restricted source
  and have not been reviewed by a qualified anatomy educator or clinician.

## Review required before importing external content

For each candidate source, record its owner, canonical URL, access method/API
terms, license and attribution requirements, permitted
modifications/redistribution, access date, and fields derived from it. Check
current terms directly; do not infer a license from public availability. Do
not scrape restricted content or ingest patient-identifiable data.

Candidate research queue remains unapproved: OpenStax anatomy and physiology;
PubMed/Europe PMC open-access records; Wger API; Wikimedia Commons; public
university materials; UI-PRMD and other motion-capture datasets.

## Data quality pipeline (planned for external imports)

1. Fetch only via permitted APIs/files and save provenance.
2. Normalize terminology while retaining source wording and synonyms.
3. Validate required fields, identifiers, relationships, and duplicate
   candidates.
4. Track source citations and licenses per field/asset.
5. Mark imported content `pending_review`; do not auto-publish generated or
   imported claims.
6. Require qualified anatomical review for content labeled validated.
7. Reject unsupported ROM values, clinical claims, and unattributed media.

## Record lifecycle

`draft → imported → pending_review → reviewed → approved → published` or
`rejected`. Publishing requires content and license checks; reviewed/validated
labels require evidence of qualified review. The current anatomy asset has
verified license/attribution metadata but remains **draft/unreviewed** for
content and clinical accuracy.
