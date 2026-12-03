# Deploying to Cloudflare Workers

Uses `@opennextjs/cloudflare`, which adapts a standalone Next.js build to run on
Workers. This is not the retired `@cloudflare/next-on-pages` adapter, and the
advice for that one does not apply.

## Setup

```bash
pnpm cf:typegen     # generates cloudflare-env.d.ts from wrangler.jsonc
pnpm build:cf       # opennextjs-cloudflare build
pnpm cf:preview     # local Workers runtime
pnpm cf:deploy      # wrangler deploy
```

Secrets, not `wrangler.jsonc` — that file is committed:

```bash
pnpm wrangler secret put NEXT_PUBLIC_SUPABASE_URL
pnpm wrangler secret put NEXT_PUBLIC_SUPABASE_ANON_KEY
pnpm wrangler secret put NEXT_PUBLIC_APP_NAME
pnpm wrangler secret put NEXT_PUBLIC_SITE_URL
```

## Version floor: 1.20.19

**Do not downgrade below 1.20.19.** Version 1.20.18 returns HTTP 500 on every
request that carries a `Cookie` header when a `proxy.ts` exists — which is every
request from a logged-in user. The symptom looks like a Supabase outage and is
not one.

## Why `output: "standalone"` is fine here

`@opennextjs/cloudflare` forces it itself:

```
packages/opennextjs-aws/src/build/buildNextApp.ts
  setStandaloneBuildMode() → process.env.NEXT_PRIVATE_STANDALONE = "true"
```

A non-standalone build is not even reachable on this path, so there is no
conflict to work around. The widespread claim that standalone breaks Cloudflare
comes from the Pages adapter era.

## `nodejs_compat` is mandatory

`wrangler.jsonc` sets `"compatibility_flags": ["nodejs_compat"]`. Next.js server
code and `@supabase/ssr` both reach for Node built-ins. Without the flag the
Worker **fails at boot, not at build**, so a green `build:cf` proves nothing.
Always run `pnpm cf:preview` and load a page.

## What does not work

| Feature | Status | Workaround |
| --- | --- | --- |
| `next/image` optimisation | Disabled (`images.unoptimized`) | Enable the paid Cloudflare Images binding, then flip the flag |
| ISR / `revalidate` | Not configured | Add an R2 incremental cache in `open-next.config.ts` **and** the binding in `wrangler.jsonc`. Without both, pages silently stop caching. |
| **Node.js middleware (`proxy.ts`)** | **Experimental** | See below |
| Long-running requests | Not supported | Move to a Queue or Durable Object |
| Native modules, `child_process` | Not supported | — |
| Reaching a LAN/VPN Supabase | Impossible | The instance must be public HTTPS |

### The middleware caveat

`pnpm build:cf` prints this, and it is not noise:

```
WARN Node.js middleware support is experimental in cloudflare, and not
officially maintained by OpenNext maintainers. Use at your own risk.
```

Next.js 16 runs `proxy.ts` on the Node runtime, and OpenNext's support for that
on Workers is best-effort.

**Why this project is still safe:** `proxy.ts` is layer 1 — session presence and
token refresh only. It is explicitly *not* an authorization boundary. The
authoritative checks are the route-group layouts (`requireRole`) and RLS. If
middleware misbehaves on Workers, the likely symptom is a missing redirect to
`/login` for an anonymous user, not a privilege escalation — the layout still
redirects, and the database still refuses.

If you cannot accept an experimental dependency, the alternative is to drop
`proxy.ts` on this target and rely on the layouts plus a client-side session
refresh. That is a real trade-off, not a free one: without middleware, tokens are
refreshed lazily instead of ahead of the request.


## The self-hosted Supabase trap

Workers cannot reach a private network address. If `NEXT_PUBLIC_SUPABASE_URL`
points at a LAN IP or a VPN-only hostname, the Worker deploys successfully and
every auth call fails at runtime with a generic network error. Expose the
instance publicly, or pick a different target.

## Adding a binding later

If you add D1, R2 or KV, you must also initialise the dev bindings in
`next.config.ts`. The template deliberately omits this because it uses no
bindings and an unawaited dynamic import in the config is a footgun. See the
comment block at the bottom of `next.config.ts` for the exact snippet.

## Debugging

```bash
pnpm cf:preview                 # reproduces production code paths locally
pnpm wrangler tail              # live logs from the deployed Worker
curl -s https://your-worker.workers.dev/api/health   # expect "target":"cloudflare"
```

If `/api/health` says `vercel`, the `BUILD_TARGET` env was not set during
`build:cf` and you are looking at a stale artifact.
