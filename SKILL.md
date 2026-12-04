---
name: nextjs-supabase-starter
description: Scaffolds a production-shaped Next.js 16 + React 19 + shadcn/ui + Supabase project into an empty directory — AGENTS.md written first as the single source of truth, role-gated user and admin dashboards with hard authorization isolation, a navy token-based design system with Inter, and Vercel / Coolify / Cloudflare deployment targets. This skill should be used when the user wants to start a new Next.js or full-stack project and the target folder is empty.
license: MIT
agent_created: true
---

# Next.js + Supabase starter

Scaffolds a working application, not a blank canvas. The output has a marketing
homepage, login and signup, a user dashboard, an admin dashboard sharing one
sidebar shell, and four independent layers of authorization — all documented in
`AGENTS.md` before any feature code is written.

## When this applies

Use when **all** of the following are true:

- The user wants to start a new project.
- The stack is Next.js / React / shadcn-ui / Supabase, or they accepted it.
- The target directory is **empty**.

Do **not** use this to retrofit an existing project. If the directory has files,
stop and tell the user — offer to scaffold into a new subdirectory instead.

## Step 0 — Preflight

Run these before asking anything. They take seconds and prevent a failed
scaffold halfway through.

```bash
node --version    # must be >= 22
pnpm --version    # must exist; if not: corepack enable
git --version
```

If any check fails, report exactly what is missing and stop. Do not attempt to
install Node or pnpm yourself.

## Step 1 — Interview

Ask in this order, one group at a time. Do not proceed until the required items
are answered.

**1. Project name** (required) — used for the display name and package slug.

**2. Supabase mode** (required) — must be an explicit choice:

| Mode | What it means |
| --- | --- |
| `cloud` | Hosted project at `*.supabase.co`. |
| `self-hosted` | Their own Supabase instance. |
| `local` | `supabase start` on this machine. |

> **If self-hosted, say this before continuing:** the URL in
> `NEXT_PUBLIC_SUPABASE_URL` is compiled into the browser bundle, so it must be
> reachable from the user's browser — not just from the server. A Docker-internal
> hostname like `http://kong:8000` will fail in the client. And if they plan to
> deploy to Cloudflare, it must be public HTTPS, because Workers cannot reach a
> LAN or VPN address.

**3. Supabase credentials** (required) — project URL and anon/publishable key.

Never echo a credential back into the conversation, and never write it into a
file that is committed. Pass it on the command line (Step 2) so it lands only in
`.env.local`. If the user pastes a key that looks like a service role key into
the anon slot, stop: that key bypasses all RLS and would ship to the browser.

**4. SaaS mode** (required) — "Is this a multi-tenant product?"

- **No** (default): roles are `user | admin`. No organizations table.
- **Yes**: adds `super_admin`, `organizations`, `memberships`, tenant-scoped RLS,
  and a `/admin/organizations` platform view.

**5. Design** — confirm, do not ask open-endedly: "Navy primary with Inter, light
and dark. Keep or change?" If they want a different colour, scaffold with navy
first and tell them the exact edit: replace the `--color-brand-*` ramp in
`src/app/globals.css`, then update the matching rows in `AGENTS.md` §9. Both, or
`pnpm lint:design` will fail — which is the point.

**6. Deploy targets** — default all three (Vercel, Coolify, Cloudflare). Ask only
if they have a known host; a subset removes nothing from the build, it just
changes what `AGENTS.md` §4 promises.

**7. Vercel credentials** (optional) — only for non-interactive `vercel --prod`.
Interactive `vercel login` needs none. Store as `VERCEL_TOKEN` in `.env.local`,
never in `AGENTS.md`.

## Step 2 — Scaffold

```bash
node scripts/scaffold.mjs \
  --name "<Project Name>" \
  --dir "<target-dir>" \
  --supabase <cloud|self-hosted|local> \
  [--saas] \
  [--supabase-url "<url>"] \
  [--anon-key "<key>"]
```

The script refuses a non-empty directory unless `--force` is passed, and never
deletes anything. If it exits non-zero, read the message and fix the cause —
do not re-run with `--force` to get past a complaint.

The template pre-approves the two dependencies that need install scripts
(`esbuild`, `workerd`) in `pnpm-workspace.yaml`, so `pnpm install` runs them
without prompting. **Do not run `pnpm approve-builds`** — it is interactive and
will hang. If the script reports a warning about ignored build scripts, a new
dependency arrived with one; add it to `pnpm-workspace.yaml` instead.

After it completes, confirm the files that matter exist:

```bash
ls AGENTS.md package.json supabase/migrations/ src/proxy.ts
```

## Step 3 — Verify

```bash
cd "<target-dir>"
node scripts/doctor.mjs          # env + Supabase reachability
node scripts/verify-project.mjs --target <vercel|docker|cloudflare>
```

`verify-project.mjs` runs lint, the design guard, the isolation guard, typecheck
and the build, then stamps `AGENTS.md` §12. **It is the only thing allowed to
write `status: PASS`.** Never hand-edit the stamp.

If a step fails, fix the cause. The stamp records which single target was
proven — do not claim the others work.

## Step 4 — Report

Tell the user, concisely:

- Where the project is and how to run it (`pnpm dev`).
- That they must fill in `.env.local` before the app will start.
- **How to become an admin**: sign up through `/signup`, then run the promote
  statement in `supabase/seed.sql`. There is no automatic admin, by design.
- Which target was verified, and that the other targets are unproven.
- Any limitation that applies to their chosen target (see §4 of the generated
  `AGENTS.md`).

## After scaffolding — the rules you must follow

`AGENTS.md` in the generated project is the contract. These four are the ones
that get skipped under time pressure:

1. **Before creating any component, run `pnpm find <term>`.** If it returns a
   match, reuse or extend it. If you create something new, add a row to the
   Component Registry in the same change.
2. **Every `"use server"` export under an admin path starts with
   `requireRole()`.** A server action is a POST endpoint; the layout guard does
   not run for it. `pnpm lint:isolation` fails the build otherwise.
3. **Never hardcode a colour, font or arbitrary length.** Tokens only. Change
   `globals.css` and `AGENTS.md` §9 together.
4. **Log the change in `AGENTS.md` §11 and set §12 to `STALE`** before you start
   editing. Re-run `verify-project.mjs` when done.

## Files in this skill

| Path | Use |
| --- | --- |
| `assets/template/` | The complete project that gets copied. |
| `scripts/scaffold.mjs` | Copy + rename + install + verify. |
| `references/supabase-setup.md` | Cloud, self-hosted and local, including the traps. |
| `references/authorization.md` | The four layers, and what each does not protect. |
| `references/agents-md-schema.md` | The section contract the agent must maintain. |
| `references/deploy-vercel.md` | Vercel specifics. |
| `references/deploy-coolify.md` | Docker and Coolify specifics. |
| `references/deploy-cloudflare.md` | OpenNext, `nodejs_compat`, and the limits. |
| `references/version-support.md` | Tested version tuple and last-verified date. |
| `references/troubleshooting.md` | Known failure modes with exact error strings. |

## Hard rules

- Never scaffold into a directory that already contains a project.
- Never commit `.env.local`, and never put a credential in `AGENTS.md`.
- Never put `SUPABASE_SERVICE_ROLE_KEY` behind a `NEXT_PUBLIC_` prefix.
- Never mark a build verified without running `verify-project.mjs`.
- Never claim a deployment target works because a different one built.
