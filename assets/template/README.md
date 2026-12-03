# __PROJECT_NAME__

__PROJECT_DESCRIPTION__

A Next.js 16 + React 19 + shadcn/ui + Supabase application, scaffolded with
[`nextjs-supabase-starter`](https://github.com/leopoldyys/nextjs-supabase-starter).

> **`AGENTS.md` is the source of truth for this project.** Read it before making
> changes. This README is for humans getting started; that file is for anyone —
> human or agent — who needs to know how the project is put together.

## Getting started

```bash
pnpm install
cp .env.example .env.local   # then fill in the Supabase values
pnpm doctor                  # verifies env + Supabase reachability
pnpm dev
```

Open <http://localhost:3000>.

### Becoming an admin

There is no automatic admin — every signup gets the `user` role, deliberately, so
that no email allow-list can silently grant privilege.

1. Sign up at `/signup`.
2. Run the promote statement in [`supabase/seed.sql`](./supabase/seed.sql), or:

```sql
update public.user_roles r
   set role = 'admin'
  from auth.users u
 where u.id = r.user_id
   and u.email = 'you@example.com';
```

3. Reload. `/admin` is now reachable; before this it returned 404.

## Commands

| Command | Does |
| --- | --- |
| `pnpm dev` | Dev server |
| `pnpm build` | Production build (Vercel and Coolify are identical) |
| `pnpm build:cf` | Cloudflare Workers build |
| `pnpm lint` | ESLint |
| `pnpm lint:design` | Rejects hardcoded colours and off-scale values |
| `pnpm lint:isolation` | Rejects admin code in user surfaces, unguarded actions |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm find <term>` | Component reuse lookup — run before creating one |
| `pnpm verify --target <t>` | Full gate, then stamps `AGENTS.md` §12 |
| `pnpm doctor` | Environment and connectivity check |
| `pnpm db:types` | Regenerate database types |

## Structure

```
src/
├── proxy.ts                  session refresh + auth redirect (not an authz boundary)
├── app/
│   ├── (marketing)/          public homepage
│   ├── (auth)/               login, signup, server actions
│   ├── auth/callback/        code exchange
│   ├── (protected)/          user dashboard — requireUser()
│   ├── (admin)/              admin area — requireRole(), returns 404 for users
│   └── api/health/           reports which artifact is deployed
├── components/
│   ├── ui/                   vendored shadcn primitives
│   ├── layout/               the shared dashboard shell
│   ├── app/                  user-facing composites
│   └── admin/                import-fenced to admin routes only
└── lib/
    ├── auth/guard.ts         requireUser / requireRole / requireSuperAdmin
    ├── supabase/             browser, server and service-role clients
    ├── nav.ts                one nav config, filtered by role
    └── env.ts                validated env with named errors
```

## Authorization in one paragraph

Four layers: the edge checks that a session exists, the admin layout checks the
role and returns 404 rather than 403, a lint rule keeps admin components out of
user bundles, and row-level security is the only layer that actually holds. Every
admin server action re-checks the caller, because a server action is a POST
endpoint that never passes through a layout. The full reasoning is in
`AGENTS.md` §7 and `references/authorization.md` in the skill.

## Deploying

| Target | Command | Note |
| --- | --- | --- |
| Vercel | `pnpm build` | Set `NEXT_PUBLIC_*` in project settings |
| Coolify | `docker build .` | `NEXT_PUBLIC_*` must be **build args** — they are inlined at build time |
| Cloudflare | `pnpm build:cf` | Secrets via `wrangler secret put` |

`/api/health` reports which artifact is live. Known per-target limitations are in
`AGENTS.md` §4 — read them before promising a feature.
