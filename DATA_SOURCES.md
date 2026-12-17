# Data sources and import policy

## Status

No external movement records have been imported. The product baseline is zero verified records. Candidate sources in the master prompt are not pre-approved for reuse.

## Review required before importing

For each source, record its owner, canonical URL, access method/API terms, license and attribution requirements, permitted modifications/redistribution, access date, and fields derived from it. Check current terms directly; do not infer a license from public availability. Do not scrape restricted content or ingest patient-identifiable data.

Candidate research queue: OpenStax anatomy and physiology; PubMed/Europe PMC open-access records; Wger API; Wikimedia Commons; public university materials; UI-PRMD and other motion-capture datasets. Each candidate remains unapproved until its current terms and content quality are reviewed.

## Data quality pipeline (planned)

1. Fetch only via permitted APIs/files and save provenance.
2. Normalize terminology while retaining source wording and synonyms.
3. Validate required fields, identifiers, relationships, and duplicate candidates.
4. Track source citations and licenses per field/asset.
5. Mark imported content `pending_review`; do not auto-publish generated or imported claims.
6. Require qualified anatomical review for content labeled validated.
7. Reject unsupported ROM values, clinical claims, and unattributed media.

## Record lifecycle

`draft → imported → pending_review → reviewed → approved → published` or `rejected`. Publishing requires content and license checks; reviewed/validated labels require evidence of qualified review.
