import "server-only";

export type AiAvailability = {
  gemini: boolean;
  rival: boolean;
};

/**
 * Reports whether server-side provider credentials are present. It does not
 * make an upstream request, so it must not be presented as a live health check.
 */
export function getAiAvailability(): AiAvailability {
  const gemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const rival = Boolean(process.env.RIVAL_API_KEY?.trim() && process.env.RIVAL_AGENT_URL?.trim());
  return { gemini, rival };
}
