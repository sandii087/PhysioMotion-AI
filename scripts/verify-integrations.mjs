#!/usr/bin/env node
/**
 * Integration verification for PhysioMotion AI.
 *
 * Default run (no network secrets are printed):
 *   - checks required environment variable names are present
 *   - probes Supabase Auth health with the public publishable key
 *   - probes row-level-security behavior through read-only REST requests
 *
 * Live run (`--live`, makes two minimal provider requests):
 *   - Gemini: one tiny streaming generation
 *   - CortexOne Rival: one tiny A2A `message/send` call
 *
 * Usage:
 *   node scripts/verify-integrations.mjs
 *   node scripts/verify-integrations.mjs --live
 *
 * Secrets are loaded from the process environment or `.env.local` and are
 * never logged. This script performs no writes and applies no migrations.
 */

import { existsSync } from "node:fs";

if (existsSync(".env.local")) {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // Fall back to the existing process environment.
  }
}

const LIVE = process.argv.includes("--live");
const results = [];

function record(ok, name, detail) {
  results.push({ ok, name, detail });
  console.log(`${ok ? "[ok]" : "[fail]"} ${name}${detail ? ` — ${detail}` : ""}`);
}

function info(name, detail) {
  console.log(`[info] ${name}${detail ? ` — ${detail}` : ""}`);
}

function hasEnv(name) {
  return Boolean(process.env[name] && process.env[name].trim().length > 0);
}

function short(text, limit = 140) {
  const normalized = String(text ?? "").replace(/\s+/g, " ").trim();
  return normalized.length > limit ? `${normalized.slice(0, limit)}…` : normalized;
}

async function requestWithTimeout(url, init, timeoutMs) {
  return fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
}

function checkConfig() {
  const required = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "RIVAL_AGENT_URL",
    "RIVAL_API_KEY",
    "GEMINI_API_KEY",
  ];
  const optional = ["NEXT_PUBLIC_SITE_URL", "GEMINI_MODEL"];

  const missing = required.filter((name) => !hasEnv(name));
  if (missing.length > 0) {
    record(false, "Environment configuration", `missing: ${missing.join(", ")}`);
    return false;
  }

  let supabaseUrl;
  let rivalUrl;
  try {
    supabaseUrl = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL.trim());
    rivalUrl = new URL(process.env.RIVAL_AGENT_URL.trim());
  } catch {
    record(false, "Environment configuration", "a configured URL is malformed");
    return false;
  }

  if (supabaseUrl.protocol !== "https:") {
    record(false, "Environment configuration", "Supabase URL must use HTTPS for hosted checks");
    return false;
  }
  if (rivalUrl.protocol !== "https:" || rivalUrl.hostname !== "cortexone-api.rival.io") {
    record(false, "Environment configuration", "Rival URL is not the approved HTTPS host");
    return false;
  }

  record(
    true,
    "Environment configuration",
    `all ${required.length} required variables present; optional present: ${
      optional.filter(hasEnv).join(", ") || "none"
    }`,
  );
  return true;
}

async function checkSupabase() {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL.trim().replace(/\/+$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.trim();

  // Auth health
  try {
    const response = await requestWithTimeout(
      `${baseUrl}/auth/v1/health`,
      { headers: { apikey: key } },
      15_000,
    );
    record(response.ok, "Supabase Auth health", `HTTP ${response.status}`);
  } catch (error) {
    record(false, "Supabase Auth health", error?.name ?? "request failed");
  }

  // Read-only REST/RLS probes. Public catalog tables should be readable (RLS
  // filters to published rows); owner-scoped tables should be denied to an
  // anonymous publishable key (401/403 because anon has no table grant).
  const probes = [
    ["movements (public catalog)", "movements?select=id,slug&limit=1", "public"],
    ["learning_events (owner-scoped)", "learning_events?select=id&limit=1", "denied"],
    ["study_plans (owner-scoped)", "study_plans?select=id&limit=1", "denied"],
    ["profiles (owner-scoped)", "profiles?select=id&limit=1", "denied"],
  ];

  for (const [label, path, expectation] of probes) {
    try {
      const response = await requestWithTimeout(
        `${baseUrl}/rest/v1/${path}`,
        {
          headers: {
            apikey: key,
            authorization: `Bearer ${key}`,
            accept: "application/json",
          },
        },
        15_000,
      );

      if (expectation === "public") {
        if (!response.ok) {
          record(false, `Supabase RLS read probe: ${label}`, `HTTP ${response.status}`);
          continue;
        }
        const rows = await response.json();
        const count = Array.isArray(rows) ? rows.length : "non-array";
        record(true, `Supabase RLS read probe: ${label}`, `HTTP 200, anonymous rows returned: ${count}`);
      } else {
        const denied = response.status === 401 || response.status === 403;
        await response.body?.cancel().catch(() => undefined);
        record(
          denied,
          `Supabase RLS read probe: ${label}`,
          denied
            ? `HTTP ${response.status}, anonymous access denied`
            : `HTTP ${response.status}, expected anonymous access to be denied`,
        );
      }
    } catch (error) {
      record(false, `Supabase RLS read probe: ${label}`, error?.name ?? "request failed");
    }
  }
}

async function checkGeminiLive() {
  const apiKey = process.env.GEMINI_API_KEY.trim();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  if (!/^[a-z0-9][a-z0-9.-]{1,80}$/i.test(model)) {
    record(false, "Gemini live streaming call", "configured model name is invalid");
    return;
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:streamGenerateContent?alt=sse`;

  try {
    const response = await requestWithTimeout(
      url,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "text/event-stream",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: "Reply with the single word READY." }] }],
          generationConfig: { temperature: 0, maxOutputTokens: 24 },
        }),
      },
      30_000,
    );

    if (!response.ok) {
      record(false, "Gemini live streaming call", `HTTP ${response.status} (${short(await response.text(), 120)})`);
      return;
    }

    const raw = await response.text();
    let text = "";
    let chunkCount = 0;
    let totalTokens;
    for (const line of raw.split("\n")) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const chunk = JSON.parse(data);
        chunkCount += 1;
        const parts = chunk.candidates?.[0]?.content?.parts ?? [];
        for (const part of parts) if (typeof part.text === "string") text += part.text;
        if (chunk.usageMetadata?.totalTokenCount) totalTokens = chunk.usageMetadata.totalTokenCount;
      } catch {
        // Ignore malformed stream chunks; report based on parsed text.
      }
    }

    const normalized = text.trim();
    const ok = normalized.length > 0;
    const tokens = totalTokens !== undefined ? `, total tokens: ${totalTokens}` : "";
    record(
      ok,
      "Gemini live streaming call",
      `model ${model}; HTTP 200; ${chunkCount} SSE chunk(s)${tokens}; reply: "${short(normalized, 80)}"`,
    );
  } catch (error) {
    record(false, "Gemini live streaming call", error?.name ?? "request failed");
  }
}

async function checkRivalLive() {
  const endpoint = process.env.RIVAL_AGENT_URL.trim();
  const apiKey = process.env.RIVAL_API_KEY.trim();

  let parsed;
  try {
    parsed = new URL(endpoint);
  } catch {
    record(false, "Rival A2A live call", "configured URL is invalid");
    return;
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== "cortexone-api.rival.io") {
    record(false, "Rival A2A live call", "endpoint is not the approved HTTPS host");
    return;
  }

  try {
    const response = await requestWithTimeout(
      parsed.toString(),
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${apiKey}`,
          "content-type": "application/json",
          accept: "application/json",
          "A2A-Version": "0.3",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "verify-integrations",
          method: "message/send",
          params: {
            message: {
              kind: "message",
              messageId: "verify-integrations-message",
              role: "user",
              parts: [{ kind: "text", text: "Reply with the single word READY." }],
            },
            configuration: { acceptedOutputModes: ["text/plain"], blocking: true },
          },
        }),
      },
      45_000,
    );

    if (!response.ok) {
      record(false, "Rival A2A live call", `HTTP ${response.status} (${short(await response.text(), 120)})`);
      return;
    }

    const payload = await response.json();
    if (payload.error) {
      record(false, "Rival A2A live call", `JSON-RPC error ${payload.error.code ?? "unknown"}`);
      return;
    }

    const result = payload.result ?? {};
    const artifactText = (result.artifacts ?? [])
      .flatMap((artifact) => artifact.parts ?? [])
      .map((part) => (typeof part.text === "string" ? part.text : ""))
      .join("")
      .trim();
    const reply = artifactText || "(no artifact text returned)";
    const state =
      result.status?.state ?? (typeof result.kind === "string" ? result.kind.replace(/^task-/, "") : "unknown");
    record(
      artifactText.length > 0,
      "Rival A2A live call",
      `HTTP 200; state: ${state}; reply: "${short(reply, 80)}"`,
    );
  } catch (error) {
    record(false, "Rival A2A live call", error?.name ?? "request failed");
  }
}

info("Mode", LIVE ? "live provider checks enabled (--live)" : "configuration + read-only Supabase probes (use --live for AI checks)");

const configOk = checkConfig();
if (configOk) {
  await checkSupabase();
  if (LIVE) {
    await checkGeminiLive();
    await checkRivalLive();
  }
}

const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} integration checks passed.`);
if (failed.length > 0) process.exitCode = 1;
