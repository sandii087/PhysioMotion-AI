import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-only Supabase privileged key.
 * Preferred: SUPABASE_SECRET_KEY (new sb_secret_... format).
 * Backward-compatible fallback: SUPABASE_SERVICE_ROLE_KEY (legacy service_role JWT).
 *
 * supabase-js sends the key as both `apikey` and `Authorization: Bearer` headers,
 * which is compatible with Supabase's new secret API keys.
 */
export function getSupabaseSecretKey(): string | null {
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  if (secret) return secret;
  const legacy = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (legacy) return legacy;
  return null;
}

export function getSupabaseUrl(): string | null {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL)?.trim();
  return url || null;
}

export function hasSupabaseSecretKey(): boolean {
  return Boolean(getSupabaseSecretKey() && getSupabaseUrl());
}

export function createSupabaseAdminClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const key = getSupabaseSecretKey();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
