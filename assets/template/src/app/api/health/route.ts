import { NextResponse } from "next/server";

/**
 * Health probe.
 *
 * Exists to answer one question the build log cannot: which artifact is
 * actually serving this request? Vercel, a Coolify container and a Cloudflare
 * Worker all build from the same source, so `target` is the only way to tell
 * them apart after a deploy.
 *
 * Deliberately does NOT touch Supabase. A health check that depends on a
 * third party turns their outage into your failed deploy.
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      target: process.env.BUILD_TARGET ?? "vercel",
      runtime: process.env.NEXT_RUNTIME ?? "nodejs",
      commit: process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GIT_COMMIT_SHA ?? null,
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "cache-control": "no-store, max-age=0",
      },
    },
  );
}
