# Movement records (draft pipeline)

This folder holds draft movement/exercise records as JSON. Records are **draft**
until source-checked and clinically reviewed.

Rules:
- No fabricated clinical validation, ROM claims, or citations.
- Every record must include at least one traceable source (URL/title) and license note.
- `contentStatus` and `animationStatus` must remain `draft`/`unreviewed` until reviewed.
- Preferred sources: open textbooks, peer-reviewed papers, licensed anatomy references, Wikipedia (CC BY-SA) for basic definitions only.

Validate with: `node scripts/validate-movement-records.mjs`
