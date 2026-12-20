import { afterEach, describe, expect, it } from "vitest";
import { getSupabaseSecretKey, hasSupabaseSecretKey } from "./admin";

const ORIGINAL = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL };
  delete process.env.SUPABASE_SECRET_KEY;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.SUPABASE_URL;
});

describe("supabase admin key compatibility", () => {
  it("prefers SUPABASE_SECRET_KEY over legacy service role key", () => {
    process.env.SUPABASE_SECRET_KEY = "sb_secret_test_fixture_not_a_real_key";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "legacy-service-role";
    expect(getSupabaseSecretKey()).toBe("sb_secret_test_fixture_not_a_real_key");
  });

  it("falls back to SUPABASE_SERVICE_ROLE_KEY for backward compatibility", () => {
    delete process.env.SUPABASE_SECRET_KEY;
    process.env.SUPABASE_SERVICE_ROLE_KEY = "legacy-service-role";
    expect(getSupabaseSecretKey()).toBe("legacy-service-role");
  });

  it("returns null when no secret key is configured", () => {
    delete process.env.SUPABASE_SECRET_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    expect(getSupabaseSecretKey()).toBeNull();
  });

  it("hasSupabaseSecretKey requires URL and key", () => {
    process.env.SUPABASE_SECRET_KEY = "sb_secret_test_fixture_not_a_real_key";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    expect(hasSupabaseSecretKey()).toBe(true);

    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_URL;
    expect(hasSupabaseSecretKey()).toBe(false);
  });
});
