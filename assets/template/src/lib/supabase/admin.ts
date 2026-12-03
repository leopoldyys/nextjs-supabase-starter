import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getPublicEnv, getServiceRoleKey } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Service-role client. BYPASSES EVERY RLS POLICY.
 *
 * Intended for offline scripts (seeding, backfills, migrations) — not for the
 * request path. Nothing in `src/app/**` should import this; privileged
 * mutations during a request go through the SECURITY DEFINER functions in
 * `supabase/migrations/0002_policies.sql` instead, which re-verify the caller's
 * own role rather than trusting whoever holds the key.
 *
 * `scripts/check-isolation.mjs` fails the build if this is imported from a
 * Client Component or from anything under `src/app/(marketing)` or
 * `src/app/(protected)`.
 */
export function createAdminClient() {
  const env = getPublicEnv();

  return createSupabaseClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    getServiceRoleKey(),
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}
