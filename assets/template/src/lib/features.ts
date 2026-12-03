/**
 * Feature flags set by the scaffold at generation time.
 *
 * These are literal values after scaffolding — the placeholder is replaced with
 * `true` or `false` — so the bundler eliminates the dead branch. They exist as
 * a module rather than as `process.env` reads because they describe what the
 * project *is*, not how it is configured at runtime: a non-SaaS build has no
 * organizations table, so no environment variable could turn the feature on.
 */

/** Multi-tenancy: organizations, memberships, tenant RLS, and the super_admin role. */
export const SAAS_ENABLED: boolean = __SAAS_FLAG__;
