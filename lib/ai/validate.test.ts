import { describe, expect, it } from "vitest";
import { AI_LIMITS, parseAiChatRequest } from "./validate";

const baseMessage = { role: "user", content: "Explain shoulder abduction." };

describe("AI chat request validation", () => {
  it("accepts a valid request with a draft movement slug", () => {
    const result = parseAiChatRequest({
      provider: "gemini",
      movementSlug: "shoulder-abduction",
      messages: [baseMessage],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.provider).toBe("gemini");
      expect(result.value.movementSlug).toBe("shoulder-abduction");
      expect(result.value.messages).toEqual([baseMessage]);
    }
  });

  it("accepts general study without a movement slug", () => {
    const result = parseAiChatRequest({
      provider: "rival",
      movementSlug: null,
      messages: [baseMessage],
    });
    expect(result.ok).toBe(true);
  });

  it("rejects unknown providers and malformed bodies", () => {
    expect(parseAiChatRequest(null).ok).toBe(false);
    expect(parseAiChatRequest([]).ok).toBe(false);
    expect(parseAiChatRequest({ provider: "other", messages: [baseMessage] }).ok).toBe(false);
    expect(parseAiChatRequest({ provider: "gemini", messages: [] }).ok).toBe(false);
  });

  it("requires the latest message to be from the learner", () => {
    expect(
      parseAiChatRequest({
        provider: "gemini",
        messages: [{ role: "assistant", content: "Hello" }],
      }).ok,
    ).toBe(false);
  });

  it("rejects empty, oversized, and excessive message lists", () => {
    expect(
      parseAiChatRequest({ provider: "gemini", messages: [{ role: "user", content: "   " }] }).ok,
    ).toBe(false);
    expect(
      parseAiChatRequest({
        provider: "gemini",
        messages: [{ role: "user", content: "a".repeat(AI_LIMITS.maxMessageChars + 1) }],
      }).ok,
    ).toBe(false);

    const tooMany = Array.from({ length: AI_LIMITS.maxMessages + 1 }, () => baseMessage);
    expect(parseAiChatRequest({ provider: "gemini", messages: tooMany }).ok).toBe(false);

    const tooLong = Array.from({ length: 10 }, () => ({
      role: "user",
      content: "a".repeat(3500),
    }));
    expect(parseAiChatRequest({ provider: "gemini", messages: tooLong }).ok).toBe(false);
  });

  it("rejects unknown movement slugs and non-string slugs", () => {
    expect(
      parseAiChatRequest({ provider: "gemini", messages: [baseMessage], movementSlug: "not-real" }).ok,
    ).toBe(false);
    expect(
      parseAiChatRequest({ provider: "gemini", messages: [baseMessage], movementSlug: 42 }).ok,
    ).toBe(false);
  });
});
