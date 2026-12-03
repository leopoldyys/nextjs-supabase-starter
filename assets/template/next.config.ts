import type { NextConfig } from "next";

/* ============================================================================
 * BUILD_TARGET
 * ----------------------------------------------------------------------------
 * One project, three deployment targets. This file is the ONLY place that is
 * allowed to know the difference between them.
 *
 * ALLOWED to branch on BUILD_TARGET (and nothing else):
 *   1. images.unoptimized        - Cloudflare Workers cannot run sharp
 *   2. the /api/health banner    - proves which artifact is actually deployed
 *   3. build-time assertions     - fail fast instead of failing at runtime
 *
 * FORBIDDEN to branch on BUILD_TARGET:
 *   output, distDir, assetPrefix, trailingSlash, basePath, experimental.*
 *
 * Rationale: if the config differs per target, then no single build exercises
 * the code path the other targets use, and "works on Vercel" stops meaning
 * anything. Keep the surface identical; vary only what physically cannot work.
 *
 * `output: "standalone"` is set UNCONDITIONALLY, deliberately:
 *   - Vercel    : harmless no-op, Vercel deploys the standard build.
 *   - Coolify   : required, the Dockerfile copies .next/standalone.
 *   - Cloudflare: @opennextjs/cloudflare sets NEXT_PRIVATE_STANDALONE=true
 *                 itself before running `next build`, so a non-standalone
 *                 build is not even reachable on that path.
 * The widespread claim that "standalone breaks Cloudflare" refers to the
 * retired @cloudflare/next-on-pages adapter, not to OpenNext Workers.
 * ==========================================================================*/

type BuildTarget = "vercel" | "docker" | "cloudflare";

const VALID_TARGETS: readonly BuildTarget[] = ["vercel", "docker", "cloudflare"];

function resolveBuildTarget(): BuildTarget {
  const raw = (process.env.BUILD_TARGET ?? "vercel").trim().toLowerCase();
  if (!VALID_TARGETS.includes(raw as BuildTarget)) {
    throw new Error(
      `[next.config] BUILD_TARGET="${raw}" is not recognised.\n` +
        `  Valid values: ${VALID_TARGETS.join(", ")}\n` +
        `  Leave it unset for Vercel.`,
    );
  }
  return raw as BuildTarget;
}

const BUILD_TARGET = resolveBuildTarget();
const IS_CLOUDFLARE = BUILD_TARGET === "cloudflare";

/**
 * Derive the Supabase hostname so next/image can render avatars and storage
 * objects without a wildcard allow-list. Self-hosted Supabase lives on an
 * arbitrary domain, so this has to come from the environment rather than a
 * hardcoded `*.supabase.co` pattern.
 */
function supabaseRemotePattern(): { protocol: "http" | "https"; hostname: string }[] {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return [];
  try {
    const url = new URL(raw);
    const protocol = url.protocol === "http:" ? "http" : "https";
    return [{ protocol, hostname: url.hostname }];
  } catch {
    return [];
  }
}

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // See the header block above. Do not make this conditional.
  output: "standalone",

  reactStrictMode: true,
  poweredByHeader: false,

  images: {
    // Cloudflare Workers have no sharp binary. Enable the Cloudflare Images
    // binding in wrangler.jsonc first if you need real optimisation there.
    unoptimized: IS_CLOUDFLARE,
    remotePatterns: supabaseRemotePattern(),
  },

  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

/* NOTE ON CLOUDFLARE DEV BINDINGS
 * `initOpenNextCloudflareForDev()` from @opennextjs/cloudflare is intentionally
 * NOT called here. This template talks to Supabase over plain HTTPS env vars
 * and uses no D1 / R2 / KV / Durable Object bindings, so `next dev` needs no
 * emulation. Adding it would mean a dynamic import inside the config that
 * either blocks startup or fires-and-forgets, for zero benefit today.
 *
 * When you DO add a binding, add this immediately below the export:
 *   if (IS_CLOUDFLARE) {
 *     import("@opennextjs/cloudflare")
 *       .then((m) => m.initOpenNextCloudflareForDev())
 *       .catch(() => {});
 *   }
 * and re-read references/deploy-cloudflare.md.
 */

export default nextConfig;
