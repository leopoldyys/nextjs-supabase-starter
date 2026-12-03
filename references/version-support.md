# Version support

## Tested tuple

Last verified: **2026-12-03**, on Node 22.22.2 / pnpm 10.32.1.

| Package | Version | Pinned because |
| --- | --- | --- |
| `next` | 16.5.0 | `proxy.ts`, Turbopack builds, `next lint` removal |
| `react` / `react-dom` | 19.3.1 | Required by Next 16 |
| `typescript` | 5.9.3 | **Do not use 7.x** — the native port is not validated against `eslint-config-next` / `typescript-eslint` |
| `@opennextjs/cloudflare` | 1.20.19 | **Floor.** 1.20.18 returns 500 on every Cookie-bearing request when `proxy.ts` exists |
| `wrangler` | 4.170.0 | Matches the OpenNext version above |
| `@supabase/ssr` | 0.12.7 | Cookie contract with the server client |
| `@supabase/supabase-js` | 2.120.0 | |
| `tailwindcss` / `@tailwindcss/postcss` | 4.3.5 | CSS-first config; no `tailwind.config.ts` |
| `eslint` | 9.39.5 | `eslint-config-next` requires ≥ 9 |
| `eslint-config-next` | 16.5.0 | Exports flat config; FlatCompat is **not** used |
| `zod` | 4.6.7 | |
| `lucide-react` | 1.87.0 | |

## Upgrade policy

Upgrades are deliberate events, not background noise. A template that tracks
`latest` is a template that breaks silently on somebody else's machine.

1. Change the version in `package.json`.
2. `pnpm install`.
3. `node scripts/verify-project.mjs --target <target>` for **each** target you
   claim to support.
4. Update this file's date and any version noted in `AGENTS.md` §2.
5. Note the upgrade in the skill's `CHANGELOG.md`.

## Known incompatibilities

| Combination | Result |
| --- | --- |
| `typescript@7.x` + `eslint-config-next@16` | Lint crashes or reports spurious type errors. Stay on 5.9. |
| `@opennextjs/cloudflare@1.20.18` + `proxy.ts` | HTTP 500 on every authenticated request. |
| `eslint-config-next@16` wrapped in `FlatCompat` | `TypeError: Converting circular structure to JSON`. Import the flat arrays directly. |
| `node-linker=isolated` + Docker | Standalone image fails at runtime with `Cannot find module`. Use `hoisted`. |
| `tailwindcss@3` + this template | shadcn components use v4 CSS variables and `@theme`. Do not downgrade. |
| Node middleware + Cloudflare Workers | `build:cf` warns it is experimental and not officially maintained by OpenNext. The build succeeds; treat `proxy.ts` behaviour there as unproven. |

## Drift detection

There is no CI in this repository yet, which means the template can rot between
releases. The mitigations are:

- The lockfile is committed, so a fresh clone resolves the exact tested tree.
- This file carries a last-verified date — if it is more than a quarter old,
  re-run the verification before trusting a scaffold.
- `references/troubleshooting.md` records the exact error strings for known
  failures, so a new break is recognisable rather than mysterious.

A weekly workflow running `verify-project.mjs` across all three targets is the
real fix and is the first thing to add if this skill gets regular use.
