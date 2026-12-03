# Supabase setup

Three modes. The app code is identical for all of them; only the URL and the
network topology differ.

## Cloud

1. Create a project at [supabase.com](https://supabase.com).
2. Project Settings → API → copy **Project URL** and the **anon / publishable** key.
3. Apply the migrations:
   ```bash
   supabase link --project-ref <ref>
   supabase db push
   ```
4. Set the redirect allow-list: Authentication → URL Configuration →
   add `<your-domain>/auth/callback` **and** `http://localhost:3000/auth/callback`.
   A missing entry here is the single most common cause of "signup works but I
   land back on /login".

## Self-hosted

Point at your own instance. Two constraints that are not obvious:

1. **The URL must be browser-reachable.** `NEXT_PUBLIC_SUPABASE_URL` is inlined
   into the client bundle at build time. `http://kong:8000` resolves inside the
   Docker network and nowhere else, so the server works and the browser fails
   with a network error on the first auth call.
2. **Cloudflare Workers need public HTTPS.** A LAN or VPN-only address is
   unreachable from the edge, so a Cloudflare deployment cannot talk to a
   self-hosted Supabase that is not exposed publicly.

Apply migrations directly:

```bash
psql "$SUPABASE_DB_URL" -f supabase/migrations/0001_identity.sql
psql "$SUPABASE_DB_URL" -f supabase/migrations/0002_policies.sql
# SaaS only:
psql "$SUPABASE_DB_URL" -f supabase/migrations/0003_saas_orgs.sql
```

Self-hosted installs usually have email confirmation **off** by default. That is
fine for internal tools and wrong for anything public — a user can sign up with
an address they do not own.

## Local

```bash
supabase start          # requires Docker
supabase db reset       # applies migrations + seed.sql
```

`supabase/config.toml` in this project sets `enable_confirmations = false` so the
signup flow is single-step. Inbucket (the local mail catcher) is on port 54324.

Local URL is `http://127.0.0.1:54321`.

## After any mode: become an admin

There is no automatic admin, deliberately — an email allow-list in a trigger is a
privilege grant hidden in code that nobody reviews.

```sql
-- sign up through /signup first, then:
update public.user_roles r
   set role = 'admin'
  from auth.users u
 where u.id = r.user_id
   and u.email = 'you@example.com';
```

For SaaS, use `'super_admin'` instead.

Verify:

```sql
select u.email, r.role
  from auth.users u
  join public.user_roles r on r.user_id = u.id;
```

## The two keys, and why the distinction matters

| Key | Scope | Safe in browser | What it can do |
| --- | --- | --- | --- |
| `anon` / publishable | `NEXT_PUBLIC_` | **Yes** | Whatever your RLS policies allow. Nothing more. |
| `service_role` | server only | **Never** | Bypasses every policy. Full database access. |

`src/lib/env.ts` refuses to boot if the anon slot contains a `service_role` JWT.
If you see that error, the key was pasted into the wrong field — replace it and
rotate the leaked key immediately, because it has already been compiled into a
client bundle.
