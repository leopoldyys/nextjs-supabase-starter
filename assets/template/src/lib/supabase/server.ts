import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { getPublicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Supabase client for Server Components, Server Actions, and route handlers.
 *
 * Reads the session from cookies. Writes go back through the cookie store when
 * the runtime allows it — in a Server Component it does not, which is why
 * `setAll` swallows the error. That is not a bug: `proxy.ts` is responsible for
 * refreshing the session and writing the new cookies, so by the time a Server
 * Component runs the tokens are already current.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const env = getPublicEnv();

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Called from a Server Component: cookies are read-only here.
            // Session refresh is handled by proxy.ts. Safe to ignore.
          }
        },
      },
    },
  );
}
