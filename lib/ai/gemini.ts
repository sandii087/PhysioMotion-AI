import "server-only";

import { AiProviderError } from "@/lib/ai/errors";
import type { AiChatMessage } from "@/lib/ai/validate";

const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const REQUEST_TIMEOUT_MS = 45_000;

type GeminiStreamChunk = {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    finishReason?: string;
  }>;
  promptFeedback?: { blockReason?: string };
};

function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AiProviderError("The Gemini provider is not configured on the server.", 503);
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  if (!/^[a-z0-9][a-z0-9.-]{1,80}$/i.test(model)) {
    throw new AiProviderError("The configured Gemini model name is not valid.", 503);
  }

  return { apiKey, model };
}

function mapUpstreamStatus(status: number): AiProviderError {
  if (status === 400) return new AiProviderError("The AI provider rejected the request. Try rephrasing it.", 400);
  if (status === 401 || status === 403) {
    return new AiProviderError("The AI provider rejected the server credentials.", 502);
  }
  if (status === 404) return new AiProviderError("The configured Gemini model is unavailable.", 503);
  if (status === 429) return new AiProviderError("The AI provider is busy right now. Try again in a moment.", 429);
  return new AiProviderError("The AI provider is temporarily unavailable.", 502);
}

function extractText(chunk: GeminiStreamChunk): { text: string; blocked: boolean; finishReason?: string } {
  if (chunk.promptFeedback?.blockReason) {
    return { text: "", blocked: true };
  }

  const candidate = chunk.candidates?.[0];
  const text = (candidate?.content?.parts ?? [])
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .join("");
  return {
    text,
    blocked: candidate?.finishReason === "SAFETY",
    finishReason: candidate?.finishReason,
  };
}

export async function streamGemini({
  messages,
  system,
  signal,
}: {
  messages: AiChatMessage[];
  system: string;
  signal: AbortSignal;
}): Promise<ReadableStream<Uint8Array>> {
  const { apiKey, model } = getGeminiConfig();
  const url = `${GEMINI_ENDPOINT}/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;

  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: messages.map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    })),
    generationConfig: {
      temperature: 0.35,
      topP: 0.9,
      maxOutputTokens: 900,
    },
  };

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "text/event-stream",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
    });
  } catch (error) {
    if (signal.aborted) {
      throw new AiProviderError("The request was cancelled.", 499, error);
    }
    throw new AiProviderError("The AI provider could not be reached. Try again shortly.", 502, error);
  }

  if (!response.ok || !response.body) {
    await response.body?.cancel().catch(() => undefined);
    throw mapUpstreamStatus(response.status);
  }

  const upstream = response.body;
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  let emitted = false;

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = upstream.getReader();
      let buffer = "";
      let closed = false;
      let blockedNoticeSent = false;

      function safeEnqueue(text: string) {
        if (closed) return;
        if (text) {
          emitted = true;
          controller.enqueue(encoder.encode(text));
        }
      }

      function processEvent(event: string) {
        for (const line of event.split("\n")) {
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (!data || data === "[DONE]") continue;

          let parsed: GeminiStreamChunk;
          try {
            parsed = JSON.parse(data) as GeminiStreamChunk;
          } catch {
            continue;
          }

          const extracted = extractText(parsed);
          if (extracted.blocked) {
            if (!blockedNoticeSent) {
              blockedNoticeSent = true;
              safeEnqueue(
                "I can't help with that request. Ask me about a movement term, study strategy, or general anatomy concept instead.",
              );
            }
            continue;
          }
          safeEnqueue(extracted.text);
        }
      }

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let boundary = buffer.indexOf("\n\n");
          while (boundary !== -1) {
            const event = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);
            processEvent(event);
            boundary = buffer.indexOf("\n\n");
          }
        }

        buffer += decoder.decode();
        if (buffer.trim()) processEvent(buffer);

        if (!emitted) {
          safeEnqueue("I don't have a response for that. Try asking about one of the draft movement terms.");
        }
        if (!closed) {
          closed = true;
          controller.close();
        }
      } catch (error) {
        if (!closed) {
          closed = true;
          controller.error(error);
        }
      } finally {
        reader.releaseLock();
      }
    },
    cancel() {
      return upstream.cancel().catch(() => undefined);
    },
  });
}
