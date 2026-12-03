import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/types/database";

/**
 * Layer 1 of the four-layer authorization contract — SESSION PRESENCE ONLY.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * This file is NOT an authorization boundary and must never be treated as one.
 *
 * It answers exactly one question: "is there a session cookie?" It does NOT
 * check roles, because doing so would need a database round trip on every
 * matched request, and because the answer would still not be authoritative —
 * a Server Action or a direct PostgREST call never passes through here.
 *
 * Role enforcement lives in:
 *   (admin)/layout.tsx        → requireRole()
 *   admin server actions      → requireRole() as the first statement
 *   RLS policies              → the actual boundary
 *
 * Its real job is session refresh: Supabase access tokens are short-lived, and
 * something has to exchange the refresh token for a new one and write the
 * rotated cookies back. That must happen before a Server Component reads them.
 * ─────────────────────────────────────────────────────────────────────────────
 */

/** Paths that require a session. Prefix match. */
const PROTECTED_PREFIXES = ["/dashboard", "/admin"];

/** Auth pages a signed-in user should be bounced away from. */
const AUTH_ROUTES = ["/login", "/signup"];

function matches(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Without credentials there is no session to refresh. Let the request
  // through so the app can render its own "Supabase is not configured" error
  // instead of failing with an opaque 500 from the edge.
  if (!url || !anonKey) return response;

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // Must be getUser(), not getSession(). getSession() trusts whatever is in the
  // cookie; getUser() validates the JWT with Supabase and is the only call
  // documented as safe to rely on server-side.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;

  if (!user && matches(pathname, PROTECTED_PREFIXES)) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.search = "";
    redirectUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(redirectUrl);
  }

  if (user && matches(pathname, AUTH_ROUTES)) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/dashboard";
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  return response;
}

export const config = {
  /**
   * Run on everything except static assets and image optimisation. Narrowing
   * this further is tempting but breaks session refresh on routes you forgot
   * to list, which surfaces as random logouts rather than an obvious error.
   */
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2)$).*)",
  ],
};
