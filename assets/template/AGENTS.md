# AGENTS.md

> **This file is the single source of truth for this project.**
> Read it before changing anything. Update it in the same change as the code.
>
> If this file and the code disagree, the code is wrong — unless the disagreement
> is in §12, in which case the stamp is stale and the code is probably fine.

---

## 0. Update routing

Find your change in the left column, edit the section on the right. Do not add
new top-level sections; extend the existing one.

| If you are… | Update |
| --- | --- |
| Adding, removing or upgrading a dependency | §2 Tech Stack |
| Adding or renaming an npm script | §3 Commands |
| Changing anything about how or where this deploys | §4 Deployment |
| Adding, removing or renaming an env var | §5 Environment Variables |
| Adding a page, route handler or route group | §6 Routes & Access Control |
| Touching a guard, a policy, or anything under `(admin)` | §7 Authorization, **and** §6 |
| Creating a component (or deciding to reuse one) | §8 Component Registry |
| Changing a colour, font, radius, shadow or spacing scale | §9 Design System, **and** `src/app/globals.css` |
| Establishing a coding convention | §10 Conventions |
| Finishing any change | §11 Change Log, then §12 Verification |

---

## 1. Project identity

| Field | Value |
| --- | --- |
| Name | `__PROJECT_NAME__` |
| Slug | `__PROJECT_SLUG__` |
| Description | __PROJECT_DESCRIPTION__ |
| Generated | `__GENERATED_AT__` by `nextjs-supabase-starter` |
| Supabase mode | `__SUPABASE_MODE__` |
| SaaS mode | `__SAAS_FLAG__` |
| Deploy targets | `__DEPLOY_TARGETS__` |

---

## 2. Tech stack

Pinned exactly. Do not use `latest`, `^` on a major, or an unpinned install —
this project exists partly so that upgrades are a deliberate, reviewable event.

| Layer | Package | Version | Why this one |
| --- | --- | --- | --- |
| Framework | `next` | 16.5.0 | App Router, `proxy.ts`, Turbopack builds |
| UI runtime | `react`, `react-dom` | 19.3.1 | Required by Next 16 |
| Language | `typescript` | 5.9.3 | **Do not upgrade to 7.x.** TS 7 is the native port and is not validated against `eslint-config-next` / `typescript-eslint` |
| Styling | `tailwindcss` | 4.3.5 | CSS-first config via `@theme`; there is no `tailwind.config.ts` |
| Components | `shadcn/ui` (vendored) | — | Source copied into `src/components/ui`, not a dependency |
| Primitives | `@radix-ui/*` | see `package.json` | Accessibility for dialog, menu, tooltip, avatar, label, separator |
| Icons | `lucide-react` | 1.87.0 | |
| Auth + DB | `@supabase/ssr` / `@supabase/supabase-js` | 0.12.7 / 2.120.0 | Cookie-based sessions; server + browser clients |
| Validation | `zod` | 4.6.7 | Env and form parsing |
| Lint | `eslint` + `eslint-config-next` | 9.39.5 / 16.5.0 | Flat config; `next lint` was removed in Next 16 |
| Format | `prettier` | 3.10.1 | |
| Cloudflare | `@opennextjs/cloudflare` / `wrangler` | 1.20.19 / 4.170.0 | **Must stay ≥ 1.20.19** — 1.20.18 returns 500 on every request carrying a Cookie header when `proxy.ts` exists |
| Package manager | `pnpm` | 10.32.1 | `node-linker=hoisted`, required by the Docker path |

**Runtime:** Node ≥ 22.

---

## 3. Commands

| Command | Does |
| --- | --- |
| `pnpm dev` | Dev server on :3000 |
| `pnpm build` | Production build (Vercel and Coolify are identical) |
| `pnpm build:cf` | Cloudflare Workers build via OpenNext |
| `pnpm start` | Serve the production build |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint:design` | Design-token guard (§9) |
| `pnpm lint:isolation` | Authorization-boundary guard (§7) |
| `pnpm find <term>` | Component reuse lookup — **run before creating a component** |
| `pnpm verify --target <t>` | lint + typecheck + build, then stamps §12 |
| `pnpm doctor` | Checks env + Supabase reachability |
| `pnpm cf:preview` / `pnpm cf:deploy` | Local Workers preview / deploy |
| `pnpm db:types` | Regenerate `src/types/database.ts` |
| `pnpm db:push` / `pnpm db:reset` | Apply migrations / reset local DB |

---

## 4. Deployment

All three targets build from one `next.config.ts`. `output: "standalone"` is set
unconditionally — Vercel ignores it, Docker requires it, and
`@opennextjs/cloudflare` forces it internally anyway.

| Target | Build | Notes |
| --- | --- | --- |
| Vercel | `pnpm build` | Zero config. `NEXT_PUBLIC_*` set in project settings. |
| Coolify | `docker build .` | Multi-stage Dockerfile, non-root, healthcheck on `/api/health`. `NEXT_PUBLIC_*` must be **build args** — they are inlined into the client bundle at build time. |
| Cloudflare | `pnpm build:cf` | `wrangler.jsonc` + `open-next.config.ts`. Secrets via `wrangler secret put`. |

### Known limitations — read before promising a feature

| Limitation | Detail |
| --- | --- |
| Cloudflare image optimisation | Disabled (`images.unoptimized`). Needs the paid Cloudflare Images binding. |
| Cloudflare ISR / `revalidate` | Not configured. Requires an incremental cache (R2) in `open-next.config.ts` **and** a binding in `wrangler.jsonc`. Without both, pages silently stop caching. |
| Cloudflare Node.js middleware | **Experimental.** `build:cf` warns that Node middleware support is not officially maintained. `proxy.ts` may misbehave; the layout guards and RLS are what actually hold. |
| Cloudflare Node APIs | `nodejs_compat` covers most, but long-running work, native modules and `child_process` are out. |
| Self-hosted Supabase + Cloudflare | Workers can only reach Supabase over **public HTTPS**. A LAN-only or VPN-only host will fail at runtime. |
| Self-hosted Supabase + browser | `NEXT_PUBLIC_SUPABASE_URL` is compiled into the client bundle, so it must be reachable from the user's browser, not just from the server. |

`BUILD_TARGET` may only affect: `images.unoptimized`, the `/api/health` banner,
and build-time assertions. See the header comment in `next.config.ts`. Adding a
fifth difference means the targets no longer share a code path, and "it works on
Vercel" stops being evidence of anything.

---

## 5. Environment variables

`.env.example` is committed and is the contract. `.env.local` holds real values
and is gitignored. Never commit a secret; never prefix a server value with
`NEXT_PUBLIC_`.

| Variable | Scope | Required | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | public | yes | Project URL. Must be browser-reachable. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | yes | Anon key. Constrained by RLS. |
| `SUPABASE_SERVICE_ROLE_KEY` | **server** | scripts only | Bypasses all RLS. Never in a Client Component. |
| `SUPABASE_DB_URL` | server | no | For `supabase db push`. |
| `NEXT_PUBLIC_APP_NAME` | public | yes | Header, titles, emails. |
| `NEXT_PUBLIC_SITE_URL` | public | yes | Canonical origin; auth redirects depend on it. |
| `VERCEL_TOKEN` / `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID` | server | no | Non-interactive Vercel deploys. |
| `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` | server | no | Non-interactive Workers deploys. |
| `COOLIFY_BASE_URL` / `COOLIFY_API_TOKEN` / `COOLIFY_APP_UUID` | server | no | Coolify API deploys. |
| `BUILD_TARGET` | build | no | `vercel` (default) \| `docker` \| `cloudflare`. |

`src/lib/env.ts` refuses to boot if the anon key slot contains a `service_role`
JWT. That check exists because the failure mode is a root credential in every
visitor's browser.

---

## 6. Routes & access control

Route groups in parentheses do not appear in the URL.

| Path | Group | Required role | Guard location |
| --- | --- | --- | --- |
| `/` | `(marketing)` | public | — |
| `/login`, `/signup` | `(auth)` | anonymous | redirects to `/dashboard` if signed in (`proxy.ts`) |
| `/auth/callback` | — | — | code exchange; validates `next` is a relative path |
| `/dashboard` | `(protected)` | any authenticated | `(protected)/layout.tsx` → `requireUser()` |
| `/dashboard/settings` | `(protected)` | any authenticated | same layout |
| `/admin` | `(admin)` | `admin`, `super_admin` | `(admin)/layout.tsx` → `requireRole()` |
| `/admin/users` | `(admin)` | `admin`, `super_admin` | same layout |
| `/admin/settings` | `(admin)` | `admin`, `super_admin` | same layout |
<!-- saas:start -->
| `/admin/organizations` | `(admin)` | `super_admin` | same layout + `requireSuperAdmin()` in the page |
<!-- saas:end -->
| `/api/health` | — | public | — |

**Adding a route:** create the page, add the guard, add a nav entry in
`src/lib/nav.ts`, then update this table and §8 if you added components.

---

## 7. Authorization & isolation

Four layers. Each one is listed with what it does **not** protect, because the
most common failure is trusting a layer for something it cannot do.

| Layer | Mechanism | Protects against | Does **not** protect against |
| --- | --- | --- | --- |
| 1. Edge | `src/proxy.ts` — session presence, refresh, redirect | Anonymous access to `/dashboard` and `/admin` | Anyone holding *a* session. Any direct action or API call. |
| 2. Layout | `(admin)/layout.tsx` → `requireRole()` → `notFound()` | Signed-in users rendering admin UI | **Server Actions.** |
| 3. Boundary | `check-isolation.mjs` + per-action re-guard | Admin code reaching user bundles; unguarded mutations | A determined bypass. This is hygiene, not a boundary. |
| 4. Database | RLS policies on every table | All direct PostgREST access with a user JWT | Nothing, if the policies are right. **This is the real boundary.** |

### Non-negotiable rules

1. **Every `"use server"` export in an admin path calls `requireRole()` as its
   first statement.** A Server Action is a POST endpoint with an id; the layout
   never runs for it. Inheriting the layout's check leaves it unguarded.
2. **Admin guards return 404, not 403.** A 403 confirms the route exists.
3. **`role` never becomes a column on `profiles`.** Users can update their own
   profile row; that would be self-service admin. It lives in `user_roles`,
   which has no write policy at all.
4. **Role writes go through `public.admin_set_role()`**, a `SECURITY DEFINER`
   function that re-checks the caller. The service-role key is never used in the
   request path.
5. **`src/components/admin/**` and `src/lib/admin/**` may only be imported from
   admin paths.** `check-isolation.mjs` enforces it.
6. **A new table ships with `enable row level security` and at least one
   policy**, in the same migration.
7. **Role checks use explicit membership** (`hasAnyRole` / `requireRole(...)`),
   not hierarchy comparison, anywhere the decision has a security consequence.
   A hierarchy silently grants future roles whatever sits above them.

---

## 8. Component Registry

**Before creating any component, run `pnpm find <term>`.** If something matches,
reuse or extend it. If you create a new one, add a row here in the same change.

> A component that is not in this table does not exist.
> Rows are never deleted — strike them through with a removal date.

`Kind` is one of `ui` (primitive), `layout` (structural), `app` (user-facing),
`admin` (admin-only, import-fenced). `Tags` are comma-separated, used by
`find-component.mjs` for fuzzy matching.

<!-- component-registry:start -->

| Name | Kind | Path | Purpose | Tags |
| --- | --- | --- | --- | --- |
| `Button` | ui | `src/components/ui/button.tsx` | Every clickable action. Variants: default, secondary, outline, ghost, destructive, link. | button, action, cta, submit |
| `Card` | ui | `src/components/ui/card.tsx` | Bordered content container with header/content/footer slots. | card, panel, surface, container |
| `Input` | ui | `src/components/ui/input.tsx` | Single-line text input. | input, field, text, form |
| `Label` | ui | `src/components/ui/label.tsx` | Accessible form label. | label, field, form |
| `Badge` | ui | `src/components/ui/badge.tsx` | Status pill. Variants: default, secondary, outline, success, warning, destructive. | badge, tag, status, pill, chip |
| `Separator` | ui | `src/components/ui/separator.tsx` | Horizontal or vertical divider. | separator, divider, rule |
| `Skeleton` | ui | `src/components/ui/skeleton.tsx` | Loading placeholder. | skeleton, loading, placeholder |
| `Table` | ui | `src/components/ui/table.tsx` | Data table with header/body/cell. | table, grid, list, rows |
| `Avatar` | ui | `src/components/ui/avatar.tsx` | User image with initials fallback. | avatar, user, profile, image |
| `Sheet` | ui | `src/components/ui/sheet.tsx` | Slide-over panel; used for mobile navigation. | sheet, drawer, modal, mobile, overlay |
| `DropdownMenu` | ui | `src/components/ui/dropdown-menu.tsx` | Context/account menus. | dropdown, menu, popover, actions |
| `Alert` | ui | `src/components/ui/alert.tsx` | Inline status message. Variants: default, success, warning, destructive. | alert, message, error, notice, banner |
| `DashboardShell` | layout | `src/components/layout/dashboard-shell.tsx` | Sidebar + header + content. Shared by the user and admin areas — do not fork it. | shell, layout, sidebar, dashboard, chrome |
| `SidebarNav` | layout | `src/components/layout/sidebar-nav.tsx` | Role-filtered nav list, collapsed and expanded modes. | sidebar, nav, menu, links |
| `UserMenu` | layout | `src/components/layout/user-menu.tsx` | Account dropdown with role badge and sign out. | user, menu, account, signout |
| `ThemeToggle` | layout | `src/components/layout/theme-toggle.tsx` | Light/dark/system switch. | theme, dark, light, mode, toggle |
| `SiteHeader` | app | `src/components/marketing/site-header.tsx` | Public marketing header. | header, nav, marketing, public |
| `SiteFooter` | app | `src/components/marketing/site-footer.tsx` | Public marketing footer. | footer, marketing, public |
| `AuthForm` | app | `src/components/auth/auth-form.tsx` | Combined sign-in / sign-up form, mode prop. | auth, login, signup, form |
| `ProfileForm` | app | `src/components/app/profile-form.tsx` | Edits the signed-in user's display name. | profile, settings, form, name |
| `StatCard` | admin | `src/components/admin/stat-card.tsx` | Metric tile with label, value, hint, icon. | stat, metric, kpi, card, number |
| `RoleSelectForm` | admin | `src/components/admin/role-select-form.tsx` | Per-row role editor, options limited by actor role. | role, admin, select, permission |

<!-- component-registry:end -->

---

## 9. Design System

**All visual values live in `src/app/globals.css`.** Components consume semantic
tokens (`bg-primary`, `text-muted-foreground`, `border`), never literals.

`pnpm lint:design` fails on: a raw hex, `rgb()`/`hsl()`/`oklch()` in a component,
an arbitrary colour or length (`text-[#0F2A5C]`, `p-13`), a raw Tailwind palette
class (`bg-blue-500`, `text-slate-700`), an inline colour or font style, or a
token in the CSS with no row in the table below. Escape hatch, for genuine
one-offs: `// design-lint-ignore <rule-id> <reason>`.
### Brand ramp — navy

| Token | Hex | Lightness step |
| --- | --- | --- |
| `--color-brand-50` | `#F2F6FC` | lightest surface |
| `--color-brand-100` | `#E1EAF9` | subtle fill |
| `--color-brand-200` | `#C0D3F0` | border accent |
| `--color-brand-300` | `#8FAEE3` | **primary on dark** |
| `--color-brand-400` | `#5A88D1` | ring on dark |
| `--color-brand-500` | `#2A5FB8` | ring on light |
| `--color-brand-600` | `#1E4B99` | links |
| `--color-brand-700` | `#163A7A` | hover |
| `--color-brand-800` | `#0F2A5C` | **primary on light** |
| `--color-brand-900` | `#0A1A33` | headings |
| `--color-brand-950` | `#050D1A` | body text |

### Semantic tokens

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--background` | `#FFFFFF` | `#060E1C` | page |
| `--foreground` | brand-950 | `#E8EEF7` | body text |
| `--card` | `#FFFFFF` | `oklch(0.205 0.038 259)` | raised surface |
| `--primary` | brand-800 | brand-300 | primary action |
| `--primary-foreground` | `#FFFFFF` | brand-950 | text on primary |
| `--secondary` | brand-100 | `oklch(0.26 0.04 259)` | secondary action |
| `--muted` | brand-50 | `#0F1B2E` | quiet background |
| `--muted-foreground` | `oklch(0.48 0.025 260)` | `oklch(0.7 0.02 258)` | secondary text |
| `--accent` | brand-100 | `#1B2A44` | hover / selected |
| `--border`, `--input` | `#E2E8F0` | `#1B2A44` | hairlines, field borders |
| `--ring` | brand-500 | brand-400 | focus ring |
| `--destructive` | `#B91C1C` | `oklch(0.62 0.18 25)` | errors, destructive actions |
| `--success` | `#15803D` | `oklch(0.7 0.15 150)` | confirmations |
| `--warning` | `#B45309` | `oklch(0.75 0.14 60)` | cautions |
| `--sidebar` | `#FAFBFD` | `#08121F` | sidebar surface |
| `--sidebar-primary` | brand-800 | brand-300 | brand mark |
| `--chart-1…5` | brand-500, brand-300, `#0E7490`, `#B45309`, `#7E22CE` | lightened | charts |

### Typography

| Token | Value |
| --- | --- |
| Font family | **Inter**, self-hosted by `next/font/google` as `--font-inter` |
| Utility | `font-sans` (maps to `--font-sans`) |
| Fallback stack | `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` |
| Mono | `font-mono` → `ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace` |
| Page title | `text-2xl font-semibold tracking-tight` |
| Section title | `text-base font-semibold` |
| Body | `text-sm` |
| Caption / meta | `text-xs text-muted-foreground` |
| Eyebrow | `text-xs font-medium tracking-wide uppercase text-muted-foreground` |

Never reference Inter by name in a component. Go through `font-sans` so the
fallback and swap behaviour stay in one place.

### Shape & motion

| Token | Value |
| --- | --- |
| `--radius` | `0.625rem` (10px) |
| `rounded-sm` / `md` / `lg` / `xl` / `2xl` | radius −4 / −2 / base / +4 / +10 |
| Shadow | `shadow-xs` inputs, `shadow-sm` cards, `shadow-lg` popovers |
| Transition | `transition-colors` for hover, `duration-200` for layout shifts |
| Theme storage key | `theme` (`light` \| `dark` \| `system`) |
| Dark mode selector | `.dark` on `<html>` |

### Rules

1. Change `globals.css` **first**, then this table. Never the other way round.
2. No raw colour, ever, outside `globals.css`. If a shade is missing, add a
   ramp step rather than reaching for a hex.
3. Contrast floors: 4.5:1 for body text, 3:1 for large text and UI boundaries.
   Verify before adding a pair.
4. Dark mode inverts `--primary` to brand-300 on purpose — brand-800 is
   unreadable on a near-black background.
5. `components/ui/**` is exempt from the design lint (vendored shadcn source).
   Do not use that exemption to style app components.

---

## 10. Conventions

1. **Server Components by default.** Add `"use client"` only for state, effects,
   event handlers or browser APIs, and push it as far down the tree as possible.
2. **Data fetching happens in Server Components.** A Client Component receives
   data as props; it does not query Supabase directly unless it genuinely needs
   live client state.
3. **Mutations are Server Actions** in the nearest `actions.ts`, each starting
   with its guard.
4. **Reuse before create.** `pnpm find <term>` is not optional.
5. **One shell for both areas.** If you find yourself writing `AdminShell`, stop.
6. **Validate at the boundary.** Parse `FormData` and env with zod; do not cast.
7. **Fail closed.** A missing role row means `user`, never `admin`.
8. **No secrets in this file.** Log what changed, never a credential value.
9. **`src/types/database.ts` is generated.** Regenerate with `pnpm db:types`
   after a migration; do not hand-edit beyond the initial scaffold.
10. **Comment the why, not the what.** A comment that restates the code is noise;
    a comment explaining a non-obvious trade-off is required.

---

## 11. Change Log

Append-only, newest last. One entry per change. Never rewrite history.

Format:

```
### YYYY-MM-DD — <type>: <one-line summary>
- **Files:** <comma-separated paths>
- **Why:** <the reason, especially if it constrains future work>
- **Impact:** <what a future agent must know; omit if obvious>
```

Types: `feat`, `fix`, `refactor`, `chore`, `docs`, `security`, `deps`.

### __GENERATED_AT__ — feat: initial scaffold

- **Files:** entire tree
- **Why:** Generated by `nextjs-supabase-starter`. Establishes the baseline this
  document describes: role-gated dashboards, four-layer authorization, navy
  design tokens, three deployment targets.
- **Impact:** The first account created is a `user`. There is no automatic admin —
  see the promote snippet in `supabase/seed.sql`.

---

## 12. Verification

The stamp below is machine-read. Only `scripts/verify-project.mjs` writes
`status: PASS`, and only after `lint`, `typecheck` and `build:<target>` all exit
zero for a **single named target**.

**Invariant: the first action of any code change is to set `status: STALE`.**
A stale stamp is not a failure; a wrong PASS is.

`target` is required and singular. One target passing says nothing about the
others — that is what CI is for.

<!-- verification:start -->
```yaml
status: STALE
target: null
verified_at: null
tool: nextjs-supabase-starter
lint: null
design: null
isolation: null
typecheck: null
build: null
```
<!-- verification:end -->
