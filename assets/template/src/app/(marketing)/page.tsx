import Link from "next/link";
import {
  ArrowRight,
  Cloud,
  Database,
  KeyRound,
  LayoutDashboard,
  Lock,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

/**
 * Homepage. Fully static — no session read, no database call, no dynamic API.
 * Every colour comes from a semantic token; `check-design.mjs` fails the build
 * if that stops being true.
 */

const FEATURES = [
  {
    icon: LayoutDashboard,
    title: "App shell included",
    description:
      "A collapsible sidebar, mobile drawer, account menu and theme toggle, shared by the user and admin areas.",
  },
  {
    icon: KeyRound,
    title: "Auth that works",
    description:
      "Supabase auth with cookie-based sessions, server-side refresh, and a proxy that keeps tokens current.",
  },
  {
    icon: ShieldCheck,
    title: "Roles from day one",
    description:
      "user, admin and super_admin, with row-level security as the real boundary rather than a UI convention.",
  },
];

const ACCESS_LAYERS = [
  {
    step: "01",
    title: "Edge",
    body: "Checks that a session exists and refreshes it. Never checks roles — it is not a security boundary.",
  },
  {
    step: "02",
    title: "Layout",
    body: "The admin route group calls requireRole() and returns 404, so protected routes never confirm they exist.",
  },
  {
    step: "03",
    title: "Boundary",
    body: "Admin components cannot be imported from user routes, and every admin action re-checks the caller.",
  },
  {
    step: "04",
    title: "Database",
    body: "Row-level security on every table. The only layer that still holds if someone calls the API directly.",
  },
];

export default function HomePage() {
  return (
    <>
      {/* ---------------- hero ---------------- */}
      <section className="surface-hero border-b">
        <div className="container-page py-20 sm:py-28">
          <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
            <Badge variant="outline" className="mb-5 gap-1.5">
              <span className="bg-success size-1.5 rounded-full" aria-hidden />
              Next.js 16 · React 19 · Supabase
            </Badge>

            <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
              Start with the security model,
              <span className="text-primary"> not after it</span>
            </h1>

            <p className="text-muted-foreground mt-6 max-w-xl text-base text-pretty sm:text-lg">
              A production-shaped starting point with role-gated dashboards, row-level security and
              three deployment targets configured from a single build.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link href="/signup">
                  Create an account
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/login">Sign in</Link>
              </Button>
            </div>

            <p className="text-muted-foreground mt-4 text-xs">
              The first account is a normal user. Promote yourself once with a single SQL statement.
            </p>
          </div>

          {/* Abstract preview of the app shell, built from tokens rather than a
              screenshot, so it follows the theme and adds no image weight. */}
          <div className="border-border/80 bg-card mx-auto mt-14 max-w-4xl overflow-hidden rounded-xl border shadow-lg">
            <div className="bg-muted/60 flex h-9 items-center gap-1.5 border-b px-3">
              <span className="bg-destructive/60 size-2.5 rounded-full" />
              <span className="bg-warning/60 size-2.5 rounded-full" />
              <span className="bg-success/60 size-2.5 rounded-full" />
            </div>
            <div className="flex">
              <div className="bg-sidebar hidden w-48 shrink-0 border-r p-3 sm:block">
                <div className="bg-sidebar-primary/15 mb-3 h-6 w-20 rounded" />
                {[0, 1, 2, 3].map((row) => (
                  <div
                    key={row}
                    className={`mb-1.5 h-7 rounded ${row === 0 ? "bg-sidebar-accent" : "bg-sidebar-accent/40"}`}
                  />
                ))}
              </div>
              <div className="flex-1 p-5">
                <div className="bg-muted mb-4 h-5 w-40 rounded" />
                <div className="mb-5 grid gap-3 sm:grid-cols-3">
                  {[0, 1, 2].map((card) => (
                    <div key={card} className="bg-muted/50 rounded-lg border p-3">
                      <div className="bg-muted-foreground/25 mb-2 h-2.5 w-12 rounded" />
                      <div className="bg-foreground/70 h-5 w-10 rounded" />
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  {[0, 1, 2, 3].map((row) => (
                    <div key={row} className="bg-muted/40 h-8 rounded" />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- features ---------------- */}
      <section id="features" className="border-b">
        <div className="container-page py-16 sm:py-20">
          <div className="mb-10 max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              What you get on the first commit
            </h2>
            <p className="text-muted-foreground mt-3">
              Not a blank canvas — a working application with the decisions already made and
              documented.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <Card key={feature.title} className="gap-4">
                <CardHeader>
                  <span className="bg-secondary text-secondary-foreground flex size-9 items-center justify-center rounded-lg">
                    <feature.icon className="size-4.5" />
                  </span>
                  <CardTitle className="mt-2 text-base">{feature.title}</CardTitle>
                  <CardDescription>{feature.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- access control ---------------- */}
      <section id="access" className="bg-muted/40 border-b">
        <div className="container-page py-16 sm:py-20">
          <div className="mb-10 max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Four layers, because one is never enough
            </h2>
            <p className="text-muted-foreground mt-3">
              Each layer states what it does <em>not</em> protect. Only the last one is a security
              boundary — the rest exist so users get a correct 404 instead of a broken page.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ACCESS_LAYERS.map((layer) => (
              <Card key={layer.step} className="gap-3 py-5">
                <CardContent className="flex flex-col gap-2">
                  <span className="text-primary font-mono text-xs font-medium">{layer.step}</span>
                  <h3 className="text-sm font-semibold">{layer.title}</h3>
                  <p className="text-muted-foreground text-sm">{layer.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="border-border bg-card mt-6 flex flex-col gap-4 rounded-lg border p-5 sm:flex-row sm:items-center">
            <span className="bg-secondary text-secondary-foreground flex size-9 shrink-0 items-center justify-center rounded-lg">
              <Users className="size-4.5" />
            </span>
            <div className="flex-1">
              <p className="text-sm font-medium">Admin-only code is physically separated</p>
              <p className="text-muted-foreground mt-1 text-sm">
                Admin components live under a fenced directory and cannot be imported into user
                routes — a lint rule enforces it, so the boundary survives the next contributor.
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/signup">Try it</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* ---------------- deploy ---------------- */}
      <section id="deploy">
        <div className="container-page py-16 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                One build, three targets
              </h2>
              <p className="text-muted-foreground mt-3">
                Vercel, Coolify via Docker, and Cloudflare Workers. The configuration is shared;
                only what physically cannot work is conditional, and the documented limits say so
                plainly.
              </p>

              <ul className="mt-6 space-y-3">
                {[
                  "Standalone output, required by Docker and forced by the Cloudflare adapter anyway",
                  "Wrangler config with nodejs_compat, so server code boots instead of failing at runtime",
                  "Health endpoint that reports which artifact is actually deployed",
                ].map((item) => (
                  <li key={item} className="flex gap-3 text-sm">
                    <span className="bg-success/15 text-success mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full">
                      <span className="bg-success size-1.5 rounded-full" />
                    </span>
                    <span className="text-muted-foreground">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Card className="gap-4">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Cloud className="text-primary size-4" />
                  <CardTitle className="text-sm">Build commands</CardTitle>
                </div>
                <CardDescription>Each target, one command.</CardDescription>
              </CardHeader>
              <CardContent>
                <dl className="space-y-3 font-mono text-xs">
                  {[
                    ["Vercel", "pnpm build"],
                    ["Coolify", "docker build ."],
                    ["Cloudflare", "pnpm build:cf"],
                  ].map(([target, command]) => (
                    <div key={target} className="flex items-center justify-between gap-4">
                      <dt className="text-muted-foreground font-sans">{target}</dt>
                      <dd className="bg-muted rounded px-2 py-1">{command}</dd>
                    </div>
                  ))}
                </dl>
                <Separator className="my-4" />
                <p className="text-muted-foreground flex items-start gap-2 text-xs">
                  <Database className="mt-0.5 size-3.5 shrink-0" />
                  Supabase Cloud, self-hosted or local — the connection is the same env contract.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* ---------------- cta ---------------- */}
      <section className="border-t">
        <div className="container-page py-16 sm:py-20">
          <div className="bg-primary text-primary-foreground relative overflow-hidden rounded-2xl px-6 py-14 text-center sm:px-12">
            <div className="relative z-10 mx-auto flex max-w-xl flex-col items-center">
              <Lock className="mb-4 size-6 opacity-80" />
              <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
                Ship the first feature, not the scaffolding
              </h2>
              <p className="text-primary-foreground/80 mt-3 text-sm text-pretty">
                Create an account to see the dashboard, then promote yourself to admin to see the
                other side of the role boundary.
              </p>
              <Button asChild size="lg" variant="secondary" className="mt-7">
                <Link href="/signup">
                  Create an account
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
