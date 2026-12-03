# Troubleshooting

Known failure modes, with the exact string you will see. Search this file by
pasting the error.

---

## `[env] Supabase is not configured.`

`src/lib/env.ts` could not validate the environment.

```
  • NEXT_PUBLIC_SUPABASE_URL: must be a valid URL, e.g. https://xyz.supabase.co
```

**Fix:** copy `.env.example` to `.env.local` and fill in the values. Then
`pnpm doctor`.

Note this is lazy validation — the marketing homepage builds and renders without
credentials on purpose, so a bare checkout still compiles.

---

## `[env] REFUSING TO START: NEXT_PUBLIC_SUPABASE_ANON_KEY contains a service_role key.`

Someone pasted the service role key into the public slot. That key bypasses every
RLS policy and is compiled into the browser bundle.

**Fix:** replace with the anon / publishable key **and rotate the leaked key**.
It has already been shipped to a client bundle, so treat it as compromised.

---

## `Converting circular structure to JSON` during lint

```
TypeError: Converting circular structure to JSON
    at .../eslintrc/lib/shared/config-validator.js
```

`eslint-config-next` v16 exports flat config arrays. Wrapping them in
`FlatCompat` — the Next 14/15 recipe — re-parses already-flat config and chokes.

**Fix:** import the arrays directly:

```js
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
export default [...nextCoreWebVitals, ...nextTypescript];
```

---

## `react-hooks/set-state-in-effect`

```
Calling setState synchronously within an effect can trigger cascading renders
```

Reading `localStorage` or a cookie in a mount effect. Two correct fixes, both
used in this template:

- Browser-only state → `useSyncExternalStore` (see `src/lib/theme.ts`).
- Layout state the server can know → read the cookie in the layout and pass it as
  a prop (see `sidebar_collapsed` in `src/lib/dashboard-shell.tsx`'s callers).

---

## `Cannot find module 'next/dist/...'` at container runtime

The Docker image built and started, then crashed.

**Cause:** pnpm's default `node-linker=isolated` produces a symlinked tree that
Next.js output tracing does not follow.

**Fix:** `.npmrc` must contain `node-linker=hoisted`. Rebuild the image and
actually run it — a green build proves nothing here.

---

## HTTP 500 on every authenticated request on Cloudflare

Every page works while signed out and fails once a session cookie exists.

**Cause:** `@opennextjs/cloudflare@1.20.18` mishandles requests carrying a Cookie
header when `proxy.ts` is present.

**Fix:** upgrade to ≥ 1.20.19 and redeploy.

---

## Cloudflare Worker deploys, then every auth call fails

The build is green, the Worker is live, and login hangs or errors with a generic
network failure.

**Cause:** `NEXT_PUBLIC_SUPABASE_URL` is unreachable from Workers — a LAN IP, a
VPN-only host, or a Docker-internal name.

**Fix:** expose Supabase on public HTTPS, or choose a different target. Workers
have no route into a private network.

---

## `signup succeeded but I was bounced back to /login`

The confirmation link redirects to a URL Supabase does not allow, so the session
is never established.

**Fix:** Authentication → URL Configuration → Redirect URLs must include
`<your-origin>/auth/callback` exactly. For Vercel previews, add
`https://*.vercel.app/**`.

Also check `NEXT_PUBLIC_SITE_URL` matches the origin users actually visit —
`signUp` builds `emailRedirectTo` from it.

---

## `infinite recursion detected in policy for relation "profiles"`

An RLS policy on `profiles` queries `profiles` to find the caller's role.

**Fix:** use `private.has_role()`, which is `SECURITY DEFINER` and therefore does
not re-enter the policy. Never inline a role lookup in a policy.

---

## `new row violates row-level security policy for table "user_roles"`

Something is trying to write `user_roles` directly. That table has **no** write
policy, by design.

**Fix:** call `public.admin_set_role(target, role)`. It re-checks the caller's
role and refuses self-changes and demoting the last super admin.

---

## `only a super_admin may grant super_admin`

Working as intended. Only a super admin can create another one.

**Fix:** have a super admin perform the change, or promote via SQL (see
`supabase/seed.sql`).

---

## `You cannot change your own role`

Working as intended — prevents both self-promotion and locking yourself out.

**Fix:** have another admin make the change, or use SQL.

---

## Admin pages return 404 for a user who should be an admin

`requireRole` returns 404 rather than 403 on purpose. Check the actual row:

```sql
select u.email, r.role
  from auth.users u
  left join public.user_roles r on r.user_id = u.id
 where u.email = 'you@example.com';
```

`null` means the trigger did not run — check that
`private.handle_new_user()` is attached to `auth.users`.

---

## `pnpm doctor` says the URL "only resolves inside the Docker network"

The hostname is `kong` or `supabase-kong`. That resolves inside a compose network
and nowhere else, but the value is compiled into the browser bundle.

**Fix:** put a real domain or tunnel in front of self-hosted Supabase.

---

## `check-isolation.mjs` exits 3 / `find-component.mjs` exits 3

The registry markers in `AGENTS.md` are missing. This is a deliberate hard stop:
without the markers, the tool cannot distinguish "no matching component" from "I
cannot read the registry", and guessing wrong is how a codebase gets four
Buttons.

**Fix:** restore `<!-- component-registry:start -->` and
`<!-- component-registry:end -->` around the table.

---

## `verify-project.mjs` stamped FAIL

Read the first failing step in the output. The stamp records it. Fix the cause
and re-run — do not edit the YAML to say `PASS`. The stamp is the only signal a
future reader has that the last change was actually built.
