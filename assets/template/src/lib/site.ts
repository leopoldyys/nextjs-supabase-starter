/**
 * Non-secret site configuration with safe defaults.
 *
 * Separate from `env.ts` on purpose: these values must be readable while
 * rendering metadata and marketing pages, before any credential exists.
 * Nothing here is validated, because a missing app name is not an error.
 */

export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME?.trim() || "Navy App";

export const APP_DESCRIPTION =
  "A Next.js, shadcn/ui and Supabase starter with role-based access control.";

/**
 * Canonical origin, used for metadataBase and auth redirect URLs.
 * Falls back to localhost so `next build` never crashes on a bare checkout.
 */
export const SITE_URL = (() => {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) {
    try {
      return new URL(raw).origin;
    } catch {
      /* fall through */
    }
  }
  return "http://localhost:3000";
})();
