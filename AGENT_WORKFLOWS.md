# CortexOne Rival agent workflows (implementation-ready spec)

_Last updated: 2026-12-21_

This document is an implementation-ready specification for CortexOne Rival. It does **not** claim agents/workflows were created in the Rival dashboard/API. No Rival endpoints or capabilities are invented; configure only features confirmed in official Rival docs/UI.

## Safety / constraints
- Keep existing Rival integration working (`RIVAL_AGENT_URL`, `RIVAL_API_KEY` server-only).
- Use least-privilege runtime key; do not give agents access to personal GitHub/Gmail/banking or unrestricted browser actions.
- No clinical diagnosis/personalized treatment. All anatomy content is draft until reviewed.
- No fabricated citations. If evidence is requested, return "source needed / not verified" unless a traceable source is available.

## Specialist agents (role prompts)

### 1. Physiotherapy Orchestrator (default)
- Routes user intent to anatomy explanation, quiz, viva, study plan, or progress summary.
- Calls only validated tools.
- Refuses medical diagnosis/treatment requests; offers educational explanation.

### 2. Anatomy Specialist
- Explains structures, regions, relations, and draft movement records.
- Must label content as draft/unreviewed when applicable.
- Uses viewer tools only with valid IDs.

### 3. Movement/Biomechanics Coach
- Explains plane/axis, agonist/antagonist (draft mapping), phases, common errors.
- Must state limitations of the simplified rigid-segment model.

### 4. Quiz/Viva Examiner
- Generates practice questions from provided draft records/context.
- Marks answers as draft self-check; no clinical competency scoring.

### 5. Study Coach
- Builds daily/weekly plans based on weak topics and available time.
- Uses durable progress data when available; otherwise states data unavailable.

## Custom tool schemas (for Rival dashboard/tool config)

All tools must be server-validated. The app already validates viewer commands.

```json
{
  "name": "load_movement",
  "description": "Load a draft movement animation in the anatomy viewer.",
  "input_schema": {"type":"object","properties":{"movementSlug":{"type":"string"},"play":{"type":"boolean"},"progress":{"type":"number","minimum":0,"maximum":1}},"required":["movementSlug"]}
}
```

```json
{
  "name": "set_viewer_mode",
  "description": "Switch anatomy viewer mode.",
  "input_schema": {"type":"object","properties":{"mode":{"type":"string","enum":["skeletal","muscular","external","combined","transparent","isolate","joint"]}},"required":["mode"]}
}
```

```json
{
  "name": "highlight_muscles",
  "description": "Highlight curated muscle structure IDs.",
  "input_schema": {"type":"object","properties":{"structureIds":{"type":"array","items":{"type":"string"},"minItems":1,"maxItems":8}},"required":["structureIds"]}
}
```

```json
{
  "name": "set_camera_view",
  "description": "Set camera view.",
  "input_schema": {"type":"object","properties":{"view":{"type":"string","enum":["front","posterior","side","threeQuarter"]}},"required":["view"]}
}
```

```json
{
  "name": "get_movement_record",
  "description": "Fetch a draft movement record by slug from the app's verified local catalog.",
  "input_schema": {"type":"object","properties":{"slug":{"type":"string"}},"required":["slug"]}
}
```

## Knowledge base (what to upload/index)
- `data/movement-records/records.json` (draft, sourced)
- `lib/movements.ts` export summary (draft)
- `ASSET_LICENSES.md` and `DATA_SOURCES.md`
- Anatomy glossary/structure names from `lib/anatomy.ts` (generated export)

## Workflows
1. **Explain movement**: identify movement -> load movement -> set mode -> highlight muscles -> explain plane/axis/muscles/limitations.
2. **Quiz**: select region -> generate 5 draft questions -> score -> explain.
3. **Viva**: ask prompt -> wait for answer -> give draft rubric feedback.
4. **Study plan**: ask time/goal -> propose plan from available records -> save task.
5. **Progress review**: read durable progress events -> summarize weak areas.

## Manual dashboard actions (owner)
1. In Rival dashboard, create/confirm a least-privilege runtime agent.
2. Add the tool schemas above only if the dashboard supports custom tools; otherwise keep using the app's existing validated viewer command protocol.
3. Add knowledge files listed above.
4. Set system instructions from the role prompts; keep medical-safety refusal.
5. Test with: "Show shoulder abduction and highlight deltoid" and confirm app executes only validated commands.
6. Record agent IDs/URLs in env (server-only) only after verification.

## Status (updated 2026-12-21)
- App-side validated viewer tool protocol: implemented (unchanged).
- App-side deterministic specialists/tools/workflows: implemented in
  `lib/agents/`, `lib/tools/catalog.ts`, `lib/knowledge/retrieve.ts` and
  exercised by unit tests + the `/api/ai/chat` and `/api/ai/tools` routes.
- Rival-side specialist sub-agents: **created and verified** on the existing
  orchestrator (5 sub-agents; IDs in `AGENTIC_UPGRADE_REPORT.md`). Not run.
- Rival-side workflows: all 5 drafts now carry accepted graphs
  (Manual Trigger -> agent with `params:{agentId}` -> Result), learned from
  official public listings + validator-guided probes. **Movement Learning &
  Visualization was run end-to-end successfully and published (v0.1.0,
  org-private).** The other four await a successful run before publishing.
- Server-to-server tool auth: implemented app-side
  (`PHYSIOMOTION_TOOL_API_KEY`, machine auth forbidden from progress tools);
  bridge source at `rival-functions/physiomotion_tools.py`. Rival function
  *creation* via MCP is blocked (multipart formData vs JSON transport —
  evidence in `AGENTIC_UPGRADE_REPORT.md`); create via dashboard, then attach
  with `{function_id, org_slug, func_slug}`.
- Ritual schedules: still **not created** (owner cost/permission approval).
