"""PhysioMotion Catalog Tools — Rival function bridge (python3.13).

Upload this file when creating the Rival function (dashboard or API
multipart create), set env vars on the function (never hardcode secrets):
  PHYSIOMOTION_API_BASE   e.g. https://physiomotion-ai-nine.vercel.app
  PHYSIOMOTION_TOOL_API_KEY  matches the app's server-only env var

The handler forwards {tool, input} events to POST /api/ai/tools and returns
the structured (attributed, draft-labelled) result to the calling agent.
Student progress is intentionally not exposed to machine auth.
"""

import json
import os
import urllib.request

TOOLS = (
    "search_movements",
    "get_movement",
    "search_anatomy_structures",
    "compare_movements",
    "list_animations",
    "generate_quiz",
    "generate_viva_questions",
    "create_flashcards",
    "create_study_schedule",
)


def handler(event):
    tool = (event or {}).get("tool")
    tool_input = (event or {}).get("input") or {}
    if tool not in TOOLS:
        return {"ok": False, "error": f"Unsupported tool: {tool!r}. Allowed: {', '.join(TOOLS)}"}
    base = os.environ.get("PHYSIOMOTION_API_BASE", "").rstrip("/")
    key = os.environ.get("PHYSIOMOTION_TOOL_API_KEY", "")
    if not base or not key:
        return {"ok": False, "error": "PhysioMotion tools bridge is not configured (env vars missing)."}
    body = json.dumps({"tool": tool, "input": tool_input}).encode("utf-8")
    request = urllib.request.Request(
        f"{base}/api/ai/tools",
        data=body,
        method="POST",
        headers={
            "content-type": "application/json",
            "x-physiomotion-tool-key": key,
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            return json.loads(response.read().decode("utf-8"))
    except Exception as exc:  # never leak credential/URL details to the agent
        return {"ok": False, "error": f"PhysioMotion tools API unavailable ({type(exc).__name__})."}


# Rival function runtimes commonly look for a `main`/`run` entrypoint as well.
main = handler
run = handler
