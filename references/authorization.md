# Authorization

Four layers. This document exists because the most common failure is trusting a
layer for something it cannot do.

## The layers

### 1. Edge — `src/proxy.ts`

Answers one question: **is there a session?**

It refreshes the access token and writes rotated cookies, then redirects
anonymous users away from `/dashboard` and `/admin`.

It does **not** check roles. A role check here would need a database round trip
on every matched request, and would still not be authoritative. Anyone with *a*
session gets past it.

### 2. Layout — `(admin)/layout.tsx`

Calls `requireRole("admin", "super_admin")`, which throws `notFound()` for a
signed-in user with the wrong role.

**404, not 403.** A 403 confirms the route exists and tells a curious user
exactly what to probe next.

It does **not** protect server actions. See layer 3.

### 3. Boundary — `check-isolation.mjs`

Two mechanical rules:

- `import-admin-from-public` — `components/admin/**` and `lib/admin/**` may only
  be imported from admin paths. Prevents admin UI (and admin queries) shipping
  into a user bundle.
- `unguarded-server-action` — every exported `"use server"` function in an admin
  path must call a guard within its first lines.

This is hygiene, not a boundary. A determined caller can still POST to an action
id. Its job is to make the two mistakes that actually happen impossible to merge.

### 4. Database — RLS policies

The only layer that holds when someone calls PostgREST directly with a stolen
JWT. Every table has `enable row level security` and at least one policy.

**If you only get one layer right, get this one right.**

## The server action rule

A Server Action compiles to a POST endpoint with an id. The route layout never
runs for it. So this is **not** protected by the layout:

```ts
// src/app/(admin)/actions.ts
"use server";

export async function deleteUser(id: string) {
  await db.delete(id); // ← callable by ANY authenticated user
}
```

This is:

```ts
"use server";

export async function deleteUser(id: string) {
  await requireRole("admin", "super_admin"); // ← first statement
  await db.delete(id);
}
```

Even with the guard, `deleteUser` must not trust that the caller came from a
page. Validate the payload, and let RLS be the backstop.

## Why `role` is not a column on `profiles`

Users can `UPDATE` their own profile row. One over-broad policy turns that into
self-service admin:

```sql
-- DO NOT DO THIS
create policy "profiles: update own" on public.profiles
  for update using (auth.uid() = id);  -- now they can set role = 'admin'
```

Privilege lives in `user_roles`, which has **no write policy at all**. The only
way to write it is `public.admin_set_role()`, a `SECURITY DEFINER` function that
re-checks the caller's own role and refuses to let anyone change their own.

## RLS recursion

A policy on `profiles` that queries `profiles` to find the caller's role
deadlocks with `infinite recursion detected in policy for relation "profiles"`.

The fix is a `SECURITY DEFINER` helper in the non-exposed `private` schema:

```sql
create or replace function private.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role); $$;
```

It runs as its owner, which bypasses RLS, so it can read `user_roles` without
re-entering the policy that called it.

## Adding a new admin-only table

```sql
alter table public.reports enable row level security;

create policy "reports: staff read"
  on public.reports for select to authenticated
  using (private.is_staff());

-- Deliberately no policy for plain `user`: closed by default.
```

Then add the route under `(admin)/`, the guard in the page, the nav entry in
`src/lib/nav.ts`, and the row in `AGENTS.md` §6.

## Tenant isolation (SaaS mode)

Two levels:

- `app_role` — platform-wide (`user | admin | super_admin`)
- `org_role` — inside one tenant (`member | admin`)

Every tenant-scoped table carries `org_id` and filters on
`private.is_org_member(org_id)`. `super_admin` bypasses tenant scoping via
`private.is_staff()`; a tenant admin does not, and cannot enumerate other
tenants.

A user can be a plain `user` platform-wide and an `admin` of their own org. Do
not collapse the two concepts.
