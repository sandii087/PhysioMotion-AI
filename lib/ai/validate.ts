import { getMovementBySlug } from "@/lib/movements";

export type AiProvider = "gemini" | "rival";

export type AiChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type AiChatRequest = {
  provider: AiProvider;
  messages: AiChatMessage[];
  movementSlug: string | null;
};

export type ParseResult =
  | { ok: true; value: AiChatRequest }
  | { ok: false; error: string };

export const AI_LIMITS = {
  maxMessages: 20,
  maxMessageChars: 4000,
  maxTotalChars: 30000,
  maxSlugChars: 64,
} as const;

export function parseAiChatRequest(input: unknown): ParseResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Send a JSON object with a provider and messages." };
  }

  const record = input as Record<string, unknown>;
  const provider = record.provider;
  if (provider !== "gemini" && provider !== "rival") {
    return { ok: false, error: "Choose a supported AI provider." };
  }

  if (!Array.isArray(record.messages) || record.messages.length === 0) {
    return { ok: false, error: "Add a message before asking the study partner." };
  }
  if (record.messages.length > AI_LIMITS.maxMessages) {
    return { ok: false, error: "This conversation is too long. Start a new chat to continue." };
  }

  const messages: AiChatMessage[] = [];
  let totalChars = 0;

  for (const item of record.messages) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { ok: false, error: "One of the messages is not valid." };
    }
    const { role, content } = item as Record<string, unknown>;
    if (role !== "user" && role !== "assistant") {
      return { ok: false, error: "Messages must be from a user or assistant." };
    }
    if (typeof content !== "string") {
      return { ok: false, error: "Each message needs text content." };
    }
    const trimmed = content.trim();
    if (!trimmed) {
      return { ok: false, error: "Messages cannot be empty." };
    }
    if (trimmed.length > AI_LIMITS.maxMessageChars) {
      return {
        ok: false,
        error: `Keep each message to ${AI_LIMITS.maxMessageChars.toLocaleString()} characters or fewer.`,
      };
    }
    totalChars += trimmed.length;
    if (totalChars > AI_LIMITS.maxTotalChars) {
      return { ok: false, error: "This conversation is too long. Start a new chat to continue." };
    }
    messages.push({ role, content: trimmed });
  }

  if (messages[messages.length - 1]?.role !== "user") {
    return { ok: false, error: "The latest message must be from the learner." };
  }

  let movementSlug: string | null = null;
  if (typeof record.movementSlug === "string" && record.movementSlug.length > 0) {
    if (record.movementSlug.length > AI_LIMITS.maxSlugChars) {
      return { ok: false, error: "The selected movement term is not valid." };
    }
    const movement = getMovementBySlug(record.movementSlug);
    if (!movement) {
      return { ok: false, error: "The selected movement term was not found." };
    }
    movementSlug = movement.slug;
  } else if (record.movementSlug !== undefined && record.movementSlug !== null && record.movementSlug !== "") {
    return { ok: false, error: "The selected movement term is not valid." };
  }

  return { ok: true, value: { provider, messages, movementSlug } };
}
