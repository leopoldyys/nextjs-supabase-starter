# Changelog

All notable changes to this skill are documented here.
This project adheres to [Semantic Versioning](https://semver.org/).

Versioning applies to the **skill**: `MAJOR` when the scaffold's generated file
layout or `AGENTS.md` section contract changes incompatibly, `MINOR` for new
flags or templates, `PATCH` for fixes and dependency bumps.

## [0.1.0] — 2026-12-03

Initial release.

### Added
- `nextjs-supabase-starter` skill: scaffolds Next.js 16 + React 19 + shadcn/ui
  + Supabase into an empty directory from a bundled, buildable template.
- `AGENTS.md` section contract written before any application code, with
  marker-wrapped Component Registry, Design System, and Verification sections.
- Role model `user | admin | super_admin` in a dedicated `user_roles` table,
  with `SECURITY DEFINER` read and write paths.
- Four-layer authorization contract: edge session check, route-group layout
  guard, import fencing, and RLS — each documented with what it does *not*
  protect.
- Routes: marketing homepage, login/signup/callback, user dashboard, admin
  dashboard, both sharing one role-filtered sidebar shell.
- Navy `--brand-*` token ramp with light and dark semantic mappings; Inter
  wired through `next/font`.
- Deployment targets: Vercel, Coolify (Docker), Cloudflare (OpenNext Workers),
  from a single `next.config.ts` with a narrow `BUILD_TARGET` switch.
- Optional SaaS mode adding `organizations`, `memberships`, tenant-scoped RLS,
  and a super-admin platform area.
- Enforcement scripts: `find-component.mjs`, `check-design.mjs`,
  `check-isolation.mjs`, `verify-project.mjs`.
- Three install channels from one repository root: manual clone,
  `npx skills add`, and the Claude Code plugin marketplace manifest.

### Known limitations
- No CI workflow yet; template drift is caught by the `version-support.md`
  last-verified date and manual re-runs. The planned fix is a weekly
  `verify-project.mjs` matrix across all three targets (see README → Roadmap).
- Verification stamp is authoritative for **one** deployment target at a time.
- Cloudflare target does not support ISR without additional bindings, and image
  optimization is disabled by default.
