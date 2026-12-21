// Agent activity payload carried in the `x-agent-activity` response header
// (base64url-encoded UTF-8 JSON) so the tutor UI can render a user-friendly
// activity panel without changing the streaming chat contract. The payload
// contains no secrets, user ids, or raw tool data — only specialist/intent
// names, tool names with ok flags, short source labels, and evaluation flags.

export type AgentActivity = {
  specialistId: string;
  specialistName: string;
  intent: string;
  provider: string;
  fallbackProvider: string | null;
  streamed: boolean;
  tools: Array<{ tool: string; ok: boolean }>;
  sources: string[];
  evaluation: {
    taskCompleted: boolean | null;
    sourceAccuracy: string;
    toolCorrectness: string;
    falseSuccessClaim: boolean;
  } | null;
};

export function encodeAgentActivity(activity: AgentActivity): string {
  const json = JSON.stringify(activity);
  // Server (Node) path; guarded so this module stays importable anywhere.
  const Buf = (globalThis as { Buffer?: typeof Buffer }).Buffer;
  if (Buf) return Buf.from(json, "utf8").toString("base64url");
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function decodeAgentActivity(headerValue: string | null): AgentActivity | null {
  if (!headerValue) return null;
  try {
    const Buf = (globalThis as { Buffer?: typeof Buffer }).Buffer;
    let json: string;
    if (Buf) {
      json = Buf.from(headerValue, "base64url").toString("utf8");
    } else {
      const base64 = headerValue.replaceAll("-", "+").replaceAll("_", "/");
      const binary = atob(base64);
      const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
      json = new TextDecoder().decode(bytes);
    }
    const parsed = JSON.parse(json) as Partial<AgentActivity>;
    if (typeof parsed.specialistId !== "string" || typeof parsed.intent !== "string") return null;
    return {
      specialistId: parsed.specialistId,
      specialistName: typeof parsed.specialistName === "string" ? parsed.specialistName : parsed.specialistId,
      intent: parsed.intent,
      provider: typeof parsed.provider === "string" ? parsed.provider : "unknown",
      fallbackProvider: typeof parsed.fallbackProvider === "string" ? parsed.fallbackProvider : null,
      streamed: parsed.streamed === true,
      tools: Array.isArray(parsed.tools)
        ? parsed.tools.filter((t) => t && typeof t.tool === "string").map((t) => ({ tool: t.tool, ok: t.ok === true })).slice(0, 8)
        : [],
      sources: Array.isArray(parsed.sources) ? parsed.sources.filter((s) => typeof s === "string").slice(0, 5) : [],
      evaluation:
        parsed.evaluation && typeof parsed.evaluation === "object"
          ? {
              taskCompleted: typeof parsed.evaluation.taskCompleted === "boolean" ? parsed.evaluation.taskCompleted : null,
              sourceAccuracy: String(parsed.evaluation.sourceAccuracy ?? "not_applicable"),
              toolCorrectness: String(parsed.evaluation.toolCorrectness ?? "no_tools_expected"),
              falseSuccessClaim: parsed.evaluation.falseSuccessClaim === true,
            }
          : null,
    };
  } catch {
    return null;
  }
}
