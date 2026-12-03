import { z } from "zod";

/**
 * Environment validation.
 *
 * Deliberately LAZY: nothing is validated at import time. If it were, the
 * marketing homepage — which needs no credentials at all — would fail to build
 * on a machine that has not created `.env.local` yet. Validation runs the first
 * time something actually needs Supabase, and produces one aggregated error
 * instead of a cascade of `undefined is not a function` at request time.
 */

function isUrl(value: string): boolean {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

const publicSchema = z.object({
  // One message per field. Chaining `.min(1).refine(isUrl)` reports two issues
  // for an empty value — "too small" and "not a URL" — which reads like two
  // separate problems instead of one missing setting.
  NEXT_PUBLIC_SUPABASE_URL: z.string().superRefine((value, ctx) => {
    if (!value.trim()) {
      ctx.addIssue({ code: "custom", message: "is not set" });
      return;
    }
    if (!isUrl(value)) {
      ctx.addIssue({
        code: "custom",
        message: "is not a valid URL (expected something like https://xyz.supabase.co)",
      });
    }
  }),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().superRefine((value, ctx) => {
    if (!value.trim()) {
      ctx.addIssue({ code: "custom", message: "is not set" });
    }
  }),
});

export type PublicEnv = z.infer<typeof publicSchema>;

const HINTS: Record<string, string> = {
  NEXT_PUBLIC_SUPABASE_URL:
    "Supabase Dashboard → Project Settings → API → Project URL. For self-hosted, this must be reachable from the BROWSER.",
  NEXT_PUBLIC_SUPABASE_ANON_KEY:
    "Supabase Dashboard → Project Settings → API → anon / publishable key.",
};

/**
 * Reads the `role` claim out of a Supabase JWT without verifying it.
 *
 * Verification is irrelevant here: this is a configuration sanity check, not an
 * auth decision. We only need to answer "did someone paste the service role key
 * into a NEXT_PUBLIC_ variable?", which would ship a root credential to every
 * visitor's browser.
 */
function jwtRole(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = payload.padEnd(Math.ceil(payload.length / 4) * 4, "=");
    const json = typeof atob === "function" ? atob(padded) : Buffer.from(padded, "base64").toString();
    const parsed = JSON.parse(json) as { role?: unknown };
    return typeof parsed.role === "string" ? parsed.role : null;
  } catch {
    return null;
  }
}

let cached: PublicEnv | null = null;

export function getPublicEnv(): PublicEnv {
  if (cached) return cached;

  const parsed = publicSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });

  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => {
        const key = String(issue.path[0] ?? "unknown");
        const hint = HINTS[key] ? `\n      ↳ ${HINTS[key]}` : "";
        return `  • ${key}: ${issue.message}${hint}`;
      })
      .join("\n");

    throw new Error(
      `[env] Supabase is not configured.\n\n${problems}\n\n` +
        `  Fix: copy .env.example to .env.local and fill in the Supabase values.\n` +
        `  Run \`pnpm doctor\` to check connectivity once they are set.\n`,
    );
  }

  // Catastrophic-misconfiguration guard. The service role key bypasses every
  // RLS policy; if it ends up in NEXT_PUBLIC_* it is compiled into the browser
  // bundle and handed to anyone who opens devtools.
  const role = jwtRole(parsed.data.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (role === "service_role") {
    throw new Error(
      "[env] REFUSING TO START: NEXT_PUBLIC_SUPABASE_ANON_KEY contains a service_role key.\n\n" +
        "  That key bypasses all Row Level Security and would be shipped to every\n" +
        "  visitor's browser. Replace it with the anon / publishable key from\n" +
        "  Supabase Dashboard → Project Settings → API, then rotate the leaked\n" +
        "  service key.\n",
    );
  }

  cached = parsed.data;
  return cached;
}

/**
 * Server-only secret. Never import this from a Client Component.
 * Used by offline scripts and the health probe, not by the request path —
 * privileged writes go through SECURITY DEFINER functions instead.
 */
export function getServiceRoleKey(): string {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) {
    throw new Error(
      "[env] SUPABASE_SERVICE_ROLE_KEY is not set.\n" +
        "  It is only required for admin scripts. Add it to .env.local — never\n" +
        "  to a NEXT_PUBLIC_ variable, and never to a Client Component.",
    );
  }
  return key;
}
