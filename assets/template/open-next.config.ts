import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * OpenNext configuration for the Cloudflare Workers target.
 *
 * Deliberately empty. The defaults are correct for this template: the app is
 * fully server-rendered with no ISR and no incremental cache.
 *
 * If you later add ISR / `revalidate`, you MUST add a cache backend here or
 * pages will silently fall back to no caching in production. The usual choice
 * is the R2 incremental cache:
 *
 *   import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
 *   export default defineCloudflareConfig({
 *     incrementalCache: r2IncrementalCache,
 *   });
 *
 * ...and then declare the R2 binding in wrangler.jsonc. Verify the import path
 * against the installed version before copying it — it has moved between
 * releases. See references/deploy-cloudflare.md.
 */
export default defineCloudflareConfig({});
