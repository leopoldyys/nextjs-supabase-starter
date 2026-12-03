"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getPublicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Supabase client for Client Components.
 *
 * Uses the anon key only. Every query it makes is constrained by the RLS
 * policies in supabase/migrations — which is exactly why those policies, not
 * this file, are the security boundary.
 *
 * Do not import this into a Server Component. Use `lib/supabase/server.ts`.
 */
export function createClient() {
  const env = getPublicEnv();

  return createBrowserClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}
