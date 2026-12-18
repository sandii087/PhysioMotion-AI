import "server-only";

import { randomUUID } from "node:crypto";
import { AiProviderError } from "@/lib/ai/errors";
import type { AiChatMessage } from "@/lib/ai/validate";

const RIVAL_HOST = "cortexone-api.rival.io";
const RIVAL_TIMEOUT_MS = 45_000;

type RivalPart = { kind?: string; text?: string };
type RivalArtifact = { parts?: RivalPart[] };
type RivalMessage = { role?: string; parts?: RivalPart[] };
type RivalResult = {
  kind?: string;
  artifacts?: RivalArtifact[];
  history?: RivalMessage[];
  message?: RivalMessage;
  status?: { state?: string; message?: { parts?: RivalPart[] } };
};

function getRivalConfig() {
  const endpoint = process.env.RIVAL_AGENT_URL?.trim();
  const apiKey = process.env.RIVAL_API_KEY?.trim();
  if (!endpoint || !apiKey) {
    throw new AiProviderError("The CortexOne Rival provider is not configured on the server.", 503);
  }

  let parsed: URL;
  try {
    parsed = new URL(endpoint);
  } catch {
    throw new AiProviderError("The configured Rival endpoint is not a valid URL.", 503);
  }

  if (parsed.protocol !== "https:" || parsed.hostname !== RIVAL_HOST) {
    throw new AiProviderError("The configured Rival endpoint is not an approved host.", 503);
  }

  return { endpoint: parsed.toString(), apiKey };
}

function partsText(parts: RivalPart[] | undefined): string {
  return (parts ?? [])
    .map((part) => (part.kind === "text" || typeof part.text === "string" ? part.text ?? "" : ""))
    .join("")
    .trim();
}

function extractRivalReply(result: RivalResult | undefined): string {
  if (!result) return "";

  if (result.status?.state === "failed") {
    throw new AiProviderError("The Rival agent could not complete the request.", 502);
  }

  const artifactText = (result.artifacts ?? []).map((artifact) => partsText(artifact.parts)).filter(Boolean).join("\n\n").trim();
  if (artifactText) return artifactText;

  const directMessage = partsText(result.message?.parts);
  if (directMessage) return directMessage;

  const history = result.history ?? [];
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const entry = history[index];
    if (entry.role === "agent" || entry.role === "ROLE_AGENT") {
      const text = partsText(entry.parts);
      if (text) return text;
    }
  }

  return partsText(result.status?.message?.parts);
}

function buildRivalPrompt(system: string, messages: AiChatMessage[]): string {
  const recent = messages.slice(-8);
  const transcript = recent
    .map((message) => `${message.role === "assistant" ? "Study partner" : "Learner"}: ${message.content}`)
    .join("\n\n");

  return [
    "You are acting as the PhysioMotion AI study partner. Follow the instructions below and reply only to the latest learner message.",
    "",
    "--- INSTRUCTIONS ---",
    system,
    "--- END INSTRUCTIONS ---",
    "",
    "Conversation so far:",
    transcript,
    "",
    "Write the next study-partner reply. Keep it educational and concise.",
  ].join("\n");
}

export async function askRival({
  messages,
  system,
  signal,
}: {
  messages: AiChatMessage[];
  system: string;
  signal: AbortSignal;
}): Promise<string> {
  const { endpoint, apiKey } = getRivalConfig();
  const prompt = buildRivalPrompt(system, messages);

  const rpcBody = {
    jsonrpc: "2.0",
    id: randomUUID(),
    method: "message/send",
    params: {
      message: {
        kind: "message",
        messageId: randomUUID(),
        role: "user",
        parts: [{ kind: "text", text: prompt }],
      },
      configuration: {
        acceptedOutputModes: ["text/plain"],
        blocking: true,
      },
    },
  };

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
        accept: "application/json",
        "A2A-Version": "0.3",
      },
      body: JSON.stringify(rpcBody),
      signal: AbortSignal.any([signal, AbortSignal.timeout(RIVAL_TIMEOUT_MS)]),
    });
  } catch (error) {
    if (signal.aborted) throw new AiProviderError("The request was cancelled.", 499, error);
    throw new AiProviderError("The Rival agent could not be reached. Try again shortly.", 502, error);
  }

  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    if (response.status === 401 || response.status === 403) {
      throw new AiProviderError("The Rival agent rejected the server credentials.", 502);
    }
    if (response.status === 429) {
      throw new AiProviderError("The Rival agent is busy right now. Try again in a moment.", 429);
    }
    throw new AiProviderError("The Rival agent is temporarily unavailable.", 502);
  }

  let payload: { result?: RivalResult; error?: { code?: number; message?: string } };
  try {
    payload = (await response.json()) as typeof payload;
  } catch (error) {
    throw new AiProviderError("The Rival agent returned an unreadable response.", 502, error);
  }

  if (payload.error) {
    throw new AiProviderError("The Rival agent returned an error for this request.", 502);
  }

  const reply = extractRivalReply(payload.result);
  if (!reply) {
    throw new AiProviderError("The Rival agent returned an empty response.", 502);
  }

  return reply.slice(0, 12000);
}
