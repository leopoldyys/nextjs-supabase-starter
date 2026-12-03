# nextjs-supabase-starter

An agent skill that scaffolds a working Next.js 16 + React 19 + shadcn/ui +
Supabase application into an empty directory — with `AGENTS.md` written **first**
as the single source of truth, role-gated user and admin dashboards, four layers
of authorization, and Vercel / Coolify / Cloudflare deployment targets from one
build.

> Not a blank canvas. The output has a homepage, login, a user dashboard, an
> admin dashboard sharing one sidebar shell, and a security model that survives
> the next contributor.

## What you get

| | |
| --- | --- |
| **Framework** | Next.js 16.5 (App Router, `proxy.ts`), React 19.3, TypeScript 5.9 |
| **UI** | shadcn/ui primitives, Tailwind v4 CSS-first tokens, Inter via `next/font` |
| **Auth** | Supabase with cookie-based sessions and server-side refresh |
| **Roles** | `user` · `admin` · `super_admin`, RLS-enforced |
| **Design** | Navy `--brand-*` ramp, light + dark, contrast-checked |
| **Deploy** | Vercel, Coolify (Docker), Cloudflare Workers |
| **Guardrails** | Component-reuse lookup, design-token lint, authorization lint |

## Install

The fastest path is to hand one line to your coding agent:

> Install this skill globally:
> `npx skills add leopoldyys/nextjs-supabase-starter --global --yes`

That works in any agent that can run a command. The three channels below do the
same thing by hand — pick one.

### Claude Code — plugin marketplace

```
/plugin marketplace add leopoldyys/nextjs-supabase-starter
/plugin install nextjs-supabase-starter@leopoldyys-skills
```

These are slash commands, so they have to be typed in Claude Code rather than
handed to an agent. The `@leopoldyys-skills` suffix is the marketplace name
declared in `.claude-plugin/marketplace.json` — without it the install command
cannot resolve which marketplace the plugin belongs to.

### Skills CLI

```bash
npx skills add leopoldyys/nextjs-supabase-starter --global --yes
```

Auto-detects the installed agent and writes the skill to the right location.
`--global --yes` matters: without them the CLI stops at an interactive
project/global prompt, which blocks any non-interactive run.

### Manual

```bash
git clone https://github.com/leopoldyys/nextjs-supabase-starter.git
cp -r nextjs-supabase-starter ~/.claude/skills/nextjs-supabase-starter
```

Works with any agent that can read files and run commands — point it at
`SKILL.md` if it does not auto-discover skills.

Then ask your agent:

> Start a new project called Acme App in `./acme` using the
> nextjs-supabase-starter skill.

The skill interviews you for the project name, Supabase mode (cloud /
self-hosted / local), whether you need multi-tenancy, and your deploy targets,
then scaffolds and verifies.

Full step-by-step walkthrough: [`docs/INSTALL.md`](./docs/INSTALL.md).

## What makes it different

**`AGENTS.md` comes first.** Thirteen fixed sections — tech stack with exact pins,
routes with required roles, the component registry, the design system, and an
append-only change log. Three sections are marker-wrapped so scripts can parse
them without depending on heading text.

**Authorization is four layers, and each one states what it does *not* protect.**
The edge only checks for a session. The admin layout returns **404, not 403**, so
protected routes do not advertise themselves. Admin components are import-fenced.
Row-level security is the only layer that actually holds — and the docs say so
rather than implying the others are equivalent.

**Server Actions are guarded individually.** A server action is a POST endpoint;
the route layout never runs for it. Every admin action re-checks the caller, and
`pnpm lint:isolation` fails the build if one does not.

**The rules are executable.** `pnpm find <term>` before creating a component.
`pnpm lint:design` rejects `bg-blue-500` and `text-[#0F2A5C]`. A broken registry
exits `3` instead of silently reporting "no matches".

## Scaffold options

```bash
node scripts/scaffold.mjs \
  --name "Acme App" \
  --dir ./acme \
  --supabase cloud          # cloud | self-hosted | local
  [--saas]                  # adds super_admin, organizations, tenant RLS
  [--targets vercel,coolify,cloudflare]
  [--supabase-url ...] [--anon-key ...]
  [--no-install] [--no-git] [--json]
```

Refuses a non-empty directory unless `--force`, and never deletes.

## After scaffolding

```bash
cd acme
# fill in .env.local
pnpm doctor                                    # env + Supabase reachability
pnpm dev
node scripts/verify-project.mjs --target vercel
```

The first account is a normal `user`. Promote yourself once — the statement is in
`supabase/seed.sql`. There is no automatic admin, deliberately.

## Known limitations

- Cloudflare: no image optimisation (needs the paid binding), no ISR without an R2
  incremental cache, and no route to a private-network Supabase.
- Verification covers **one** target per run. A PASS for Vercel says nothing about
  the others.
- No CI in this repo yet; template drift is caught by the last-verified date in
  `references/version-support.md`.

## Roadmap

- **CI matrix.** A weekly workflow running `verify-project.mjs` against all three
  targets — `vercel`, `coolify`, `cloudflare` — is the real fix for template rot.
  It turns the last-verified date in `references/version-support.md` from
  something remembered into something enforced.
- **Dependency refresh.** The tested tuple in `references/version-support.md` is
  re-verified by hand today; the matrix above should drive it.

## Documentation

| File | Contents |
| --- | --- |
| `SKILL.md` | The skill contract: preflight, interview, scaffold, verify |
| `references/authorization.md` | The four layers in depth |
| `references/agents-md-schema.md` | The `AGENTS.md` section contract |
| `references/supabase-setup.md` | Cloud, self-hosted, local, and the traps |
| `references/deploy-{vercel,coolify,cloudflare}.md` | Per-target specifics |
| `references/troubleshooting.md` | Known failures with exact error strings |
| `references/version-support.md` | Tested tuple and upgrade policy |

## License

MIT
