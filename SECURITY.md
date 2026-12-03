# Security Policy

## Credential handling

This skill scaffolds projects that connect to Supabase and deploy to Vercel and
Cloudflare. It handles credentials, so the rules are non-negotiable:

1. **`.env.example` is the only committed env file.** It contains key names,
   purposes, and whether each value is exposed to the browser. It never
   contains a real value.
2. **`.env.local` holds real values and is gitignored.** The scaffold script
   writes it; `git init` runs after, and `.gitignore` covers it before the
   first commit exists.
3. **`SUPABASE_SERVICE_ROLE_KEY` is server-only.** It must never carry a
   `NEXT_PUBLIC_` prefix, never appear in a Client Component, and never be
   inlined into a bundle. It bypasses every RLS policy.
4. **The service-role key is not used in the request path.** Privileged
   mutations go through `SECURITY DEFINER` SQL functions that verify the
   caller's own role (`public.admin_set_role`), not through an admin client
   that trusts the request.
5. **No secrets in `AGENTS.md`.** The change log records *what* changed, never
   credential values. `check-isolation.mjs` also flags the service-role client
   being imported into a Client Component, which is the usual way that key leaks.
6. **Never paste credentials into an agent conversation.** The skill prompts
   for values and writes them directly to `.env.local`; it does not echo them.

## Generated project posture

A scaffolded project ships with:

- Row Level Security **enabled** on every table in `public`, with no table left
  policy-free by accident.
- Role checks at four independent layers (see `references/authorization.md`).
- Admin guards returning **404**, not 403, so protected routes do not disclose
  their existence.
- `pnpm audit` runnable at any time; no `--force` installs.

## Reporting

Open a private security advisory on the repository rather than a public issue.
Include the skill version from `CHANGELOG.md`, the scaffold flags used, and the
generated `AGENTS.md` verification stamp if present.
