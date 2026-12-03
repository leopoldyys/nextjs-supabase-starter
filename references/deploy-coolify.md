# Deploying to Coolify (Docker)

The Dockerfile in the template is multi-stage, runs as a non-root user, and
healthchecks `/api/health`.

## The one thing that breaks

`NEXT_PUBLIC_*` variables are **inlined into the client bundle at build time**.
Setting them only as runtime environment variables in Coolify produces a
container that starts fine and then has `undefined` for the Supabase URL in the
browser.

They must be **build arguments**:

```bash
docker build \
  --build-arg NEXT_PUBLIC_SUPABASE_URL="https://xyz.supabase.co" \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY="sb_publishable_..." \
  --build-arg NEXT_PUBLIC_SITE_URL="https://app.example.com" \
  --build-arg NEXT_PUBLIC_APP_NAME="Acme" \
  -t acme .
```

Server-only variables (`SUPABASE_SERVICE_ROLE_KEY`) are read at **runtime** and
can be set normally.

## Coolify configuration

1. New Resource → Application → your Git repository.
2. Build pack: **Dockerfile**. Dockerfile location: `Dockerfile`.
3. **Build arguments** — add the four `NEXT_PUBLIC_*` values here, not under
   runtime environment.
4. **Environment variables** — runtime values, including any server secret.
5. Port: `3000`. Health check path: `/api/health`.

## Why `output: "standalone"` is set unconditionally

The Dockerfile copies `.next/standalone` and runs `node server.js`. That layout
only exists when `output: "standalone"` is configured. Vercel ignores the
setting; `@opennextjs/cloudflare` sets the equivalent flag itself before running
`next build`. So one setting serves all three targets, and there is no
per-target config to drift.

## Why `node-linker=hoisted`

In `.npmrc`. Next.js output file tracing does not reliably follow pnpm's
symlinked store. With the default `isolated` linker you get an image that builds,
starts, and then fails at runtime with:

```
Error: Cannot find module 'next/dist/server/next-server.js'
```

If you switch the linker, rebuild the image and actually run it before trusting
the change.

## Verifying the image

```bash
docker build -t acme .
docker run --rm -p 3000:3000 --env-file .env.production acme
curl -s localhost:3000/api/health
```

`/api/health` should report `"target": "docker"` — the Dockerfile sets
`BUILD_TARGET=docker` at build time. If it says `vercel`, the build args or the
`ENV` line were lost.

## Updating

Coolify rebuilds on push. Because the `NEXT_PUBLIC_*` values are baked in,
**changing the Supabase URL or anon key requires a rebuild**, not a restart. This
is the most common source of "I updated the env var and nothing changed".
