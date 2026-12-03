# Deploying to Vercel

The easiest of the three, because Vercel is the environment Next.js is built for.

## Setup

1. Import the repository at [vercel.com/new](https://vercel.com/new).
2. Framework preset: **Next.js** (auto-detected). Leave build command and output
   directory alone.
3. Add environment variables:

   | Key | Environments |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Production, Preview, Development |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Production, Preview, Development |
   | `NEXT_PUBLIC_SITE_URL` | Production only (use the real domain) |
   | `NEXT_PUBLIC_APP_NAME` | all |
   | `SUPABASE_SERVICE_ROLE_KEY` | Production only, if a script needs it |

4. Add the domain to Supabase: Authentication → URL Configuration → Redirect URLs
   → `https://your-domain/auth/callback`.

## Non-interactive deploys

Only needed for CI or scripting:

```bash
pnpm dlx vercel --prod --token "$VERCEL_TOKEN"
```

`VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` are required when the directory is not
already linked. Store all three in `.env.local`, never in `AGENTS.md`.

## Notes specific to this template

- `output: "standalone"` in `next.config.ts` is a harmless no-op here. Vercel
  deploys the standard build; the setting exists for Docker and is forced by
  OpenNext anyway.
- `BUILD_TARGET` should stay unset (defaults to `vercel`). `/api/health` will
  report `"target": "vercel"`, which is how you confirm the right artifact is
  live.
- Preview deployments get a different origin each time. `NEXT_PUBLIC_SITE_URL`
  is used to build auth redirects, so either pin it to the production domain or
  add `https://*.vercel.app/**` to the Supabase redirect allow-list for preview
  auth to work.

## Common failures

| Symptom | Cause |
| --- | --- |
| `Invalid login credentials` on every attempt in preview | Preview origin not in Supabase's redirect allow-list. |
| Env var present in the dashboard but `undefined` in the browser | Name does not start with `NEXT_PUBLIC_`, or was added only to the Production environment. |
| Build succeeds, all pages 500 | `NEXT_PUBLIC_SUPABASE_URL` malformed — `src/lib/env.ts` throws a named error; check the function logs. |
