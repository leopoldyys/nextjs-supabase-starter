# Installing and using this skill

For anyone setting this up on their own machine. About 15 minutes, most of it
waiting for `pnpm install`.

If you get stuck, jump to [Troubleshooting](#troubleshooting) — the errors there
are the ones that actually happen.

---

## 1. Before you start

Check these three. If any fails, fix it first — the scaffold refuses to run
rather than half-finishing.

```bash
node --version    # need v22 or newer
pnpm --version    # need 10.x
git --version     # any recent version
```

**Node too old?** Install v22 LTS from [nodejs.org](https://nodejs.org).

**`pnpm: command not found`?** Node ships Corepack, which can enable it:

```bash
corepack enable
pnpm --version
```

**On Windows:** use Git Bash or PowerShell. Everything in this skill is Node, so
both work — there is no bash-only script to trip over.

You also need a **Supabase account** (free tier is fine) at
[supabase.com](https://supabase.com). Create a project and leave the tab open;
you will need two values from **Project Settings → API** in a moment.

---

## 2. Install the skill

Pick **one** of these. All three install the same thing.

### Option A — one command (recommended)

```bash
npx skills add leopoldyys/nextjs-supabase-starter --global --yes
```

The CLI detects which agent you have and writes the skill to the right place. If
it asks which agent, pick yours. Keep `--global --yes` if you are pasting this
into an agent rather than typing it: without them the CLI waits on an
interactive project/global prompt and the run hangs.

### Option B — Claude Code plugin marketplace

Inside Claude Code:

```
/plugin marketplace add leopoldyys/nextjs-supabase-starter
/plugin install nextjs-supabase-starter@leopoldyys-skills
```

The `@leopoldyys-skills` part is the marketplace name. Typing just
`nextjs-supabase-starter` will fail to resolve — it needs to know *which*
marketplace the plugin lives in.

### Option C — manual (works with any agent)

```bash
git clone https://github.com/leopoldyys/nextjs-supabase-starter.git
```

Then either copy it into your agent's skills directory:

```bash
# Claude Code, personal (all projects)
cp -r nextjs-supabase-starter ~/.claude/skills/nextjs-supabase-starter
```

…or just leave the clone where it is and tell your agent where to look. The skill
is plain instructions plus scripts, so any agent that can read files and run
commands can use it — Cursor, Codex, Gemini CLI, Copilot, or anything else:

> Read `path/to/nextjs-supabase-starter/SKILL.md` and follow it to scaffold a new
> project.

---

## 3. Check it installed

Ask your agent:

> What does the nextjs-supabase-starter skill do?

You should get a description of scaffolding a Next.js + Supabase project with
`AGENTS.md`, role-gated dashboards and three deploy targets. If the agent has no
idea what you mean, the skill is not being discovered — see
[Troubleshooting](#troubleshooting).

---

## 4. Create your first project

Make an **empty** directory, then ask:

> Start a new project called My App in `./my-app` using the
> nextjs-supabase-starter skill.

The agent will ask you, in order:

| Question | What to answer |
| --- | --- |
| Project name | Anything, e.g. `My App` |
| Supabase mode | `cloud` if you just made a project on supabase.com |
| Supabase URL + anon key | Paste from Project Settings → API |
| SaaS? | `no` unless you specifically need multi-tenancy |
| Design | Navy + Inter is the default; say "keep" |
| Deploy targets | All three is fine — it costs nothing |

Then it scaffolds and runs the verification gate. You will see lint, the design
guard, the authorization guard, typecheck and a production build all pass, and
`AGENTS.md` gets stamped `PASS`.

**Never paste your `service_role` key.** The skill asks for the **anon /
publishable** key only. If you paste the wrong one, the app refuses to start and
tells you why — that check exists because the service role key would otherwise be
shipped to every visitor's browser.

---

## 5. Run it

```bash
cd my-app
pnpm dev
```

Open <http://localhost:3000>. You should get the navy homepage. Click **Get
started** and create an account.

**If signup says "Confirm your email":** that is Supabase's default for hosted
projects. Either click the link in your inbox, or turn it off under
Authentication → Providers → Email → *Confirm email* while you are developing.

---

## 6. Become an admin

This is the step everyone forgets, and then reports "the admin area is broken".

Every new account gets the `user` role. There is no automatic admin, on purpose —
an email allow-list buried in a database trigger is a privilege grant nobody
reviews.

1. Sign up at `/signup` first.
2. Run this in Supabase → SQL Editor:

```sql
update public.user_roles r
   set role = 'admin'
  from auth.users u
 where u.id = r.user_id
   and u.email = 'your-email@example.com';
```

3. Reload the app. `/admin` now works.

**Before you do this, `/admin` returns 404 — not 403.** That is deliberate: a
"forbidden" page would confirm the route exists. A 404 tells an ordinary user
nothing.

---

## 7. What to do next

The generated `AGENTS.md` is the contract for the rest of the project. Read
§7 (authorization) and §9 (design system) before writing features.

Four commands you will use constantly:

```bash
pnpm find button          # before creating ANY component — reuse what exists
pnpm lint:design          # catches hardcoded colours
pnpm lint:isolation       # catches admin code leaking into user pages
pnpm verify --target vercel   # the full gate, then stamps AGENTS.md
```

If you only remember one thing: **run `pnpm find <term>` before creating a
component.** It is the difference between a codebase and a junk drawer.

---

## Troubleshooting

### The agent does not know what the skill is

- Option A/B: re-run the install and check it reported success.
- Option C: confirm the path you gave the agent actually exists, and that
  `SKILL.md` is at its root.
- Claude Code: `ls ~/.claude/skills/` should list `nextjs-supabase-starter`.

### `Node 22 or newer is required`

You are on Node 18 or 20. Install v22 LTS. If you use `nvm`:
`nvm install 22 && nvm use 22`.

### `pnpm not found` during scaffold

```bash
corepack enable
```

### `Target directory is not empty`

The scaffold only writes into an empty directory, so it cannot overwrite your
work. Make a new folder, or move the existing files out first. Do **not** reach
for `--force` unless you genuinely want to merge into that directory.

### `[env] Supabase is not configured`

`.env.local` is missing values. Open it and fill in
`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, then:

```bash
pnpm doctor
```

### `[env] REFUSING TO START: ... contains a service_role key`

You pasted the service role key into the anon slot. Replace it with the **anon**
key, then rotate the service role key in the Supabase dashboard — it has already
been compiled into a browser bundle, so treat it as leaked.

### `pnpm doctor` says Supabase is unreachable

- Check the project is not paused (free-tier projects pause when idle).
- Check the URL has no trailing slash and starts with `https://`.
- On a restricted network, outbound requests may be blocked — try a phone hotspot
  to confirm.

### Signup succeeds but I land back on `/login`

Email confirmation is on. Either confirm via the email, or turn confirmation off
in Authentication → Providers → Email.

### `/admin` returns 404

Either you have not promoted your account (§6), or you promoted the wrong email.
Check:

```sql
select u.email, r.role
  from auth.users u
  left join public.user_roles r on r.user_id = u.id
 where u.email = 'your-email@example.com';
```

If `role` is `null`, the signup trigger did not run — re-apply
`supabase/migrations/0001_identity.sql`.

### A build fails after I edited something

Run `node scripts/verify-project.mjs --target vercel` and read the first failing
step. Do not edit the stamp in `AGENTS.md` to say `PASS` — it is the only signal
that the last change was actually built.

More, with exact error strings: `references/troubleshooting.md` in the skill.

---

## Publishing your own copy

### Publish once, then share the URL

1. Replace `leopoldyys` in four files: `README.md`, `docs/INSTALL.md`,
   `assets/template/README.md`, `.claude-plugin/plugin.json`,
   `.claude-plugin/marketplace.json`.

   ```bash
   # Linux / Git Bash
   grep -rl "leopoldyys" --include="*.md" --include="*.json" . \
     | xargs sed -i 's/leopoldyys/yourhandle/g'

   # macOS (BSD sed needs an explicit backup suffix)
   grep -rl "leopoldyys" --include="*.md" --include="*.json" . \
     | xargs sed -i '' 's/leopoldyys/yourhandle/g'
   ```
2. Push to GitHub. Make it **public** — `npx skills add` and the plugin
   marketplace both need to clone it anonymously.
3. Share the repo URL. That is the whole distribution step.

### What to expect on first run

- **First `pnpm install` takes 1–2 minutes.** Run it ahead of time, or say so up
  front.
- **Supabase signup is the slowest step** and the most likely to fail on a
  restricted network. Have a couple of pre-made projects on hand.
- **The 404-not-403 behaviour surprises everyone once.** Call it out before it
  is hit.
- **The first instinct is to create a new Button.** The `pnpm find` habit is the
  one worth reinforcing — it is the skill's actual point.

### Reviewing the output

Every generated project self-documents. Useful checks:

| Check | Where |
| --- | --- |
| Are the design tokens intact? | `pnpm lint:design` |
| Is admin code still isolated? | `pnpm lint:isolation` |
| Is the change log real? | `AGENTS.md` §11 |
| Was it actually built? | `AGENTS.md` §12 `status:` and `target:` |
| Were components reused? | `AGENTS.md` §8 row count vs. `src/components` file count |

Adding three components *and* three registry rows means the point landed. Adding
three components and no rows means it did not — and the tooling will not
catch that for you, because a stale registry is a documentation failure, not a
build failure.
