import "server-only";

import type { AgentTrace } from "@/lib/agents/trace";
import { hashUserId } from "@/lib/agents/trace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Best-effort durable trace persistence. Returns false (without throwing)
 * when the service-role client or the `agent_traces` table is unavailable
 * (for example before the local migration in
 * supabase/migrations/20261221120000_agent_traces.sql is applied to hosted).
 * User ids are stored only as a one-way hash.
 */
export async function recordAgentTrace(trace: AgentTrace, userId: string): Promise<boolean> {
  const client = createSupabaseAdminClient();
  if (!client) return false;
  try {
    const { error } = await client.from("agent_traces").insert({
      trace_id: trace.traceId,
      user_id_hash: hashUserId(userId),
      user_intent: trace.userIntent,
      selected_agent: trace.selectedAgent,
      provider: trace.provider,
      tool_calls: trace.toolCalls,
      tool_results_summary: trace.toolResultsSummary,
      errors: trace.errors,
      latency_ms: trace.latencyMs,
      final_response_preview_redacted: trace.finalResponsePreviewRedacted,
      evaluation: trace.evaluation,
      schema: trace.schema,
    });
    return !error;
  } catch {
    return false;
  }
}
