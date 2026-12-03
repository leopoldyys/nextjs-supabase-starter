# AGENTS.md section contract

The generated project's `AGENTS.md` has a fixed, numbered structure. This file
explains what each section is for and how to maintain it, so the document stays
useful after the tenth feature rather than degrading into a stale README.

## Why a fixed schema

Free-form agent instructions fail predictably: the change log gets written in
three different places, the design notes drift from the CSS, and a new agent
cannot tell whether a section is current or abandoned.

A fixed schema makes the document parseable by scripts and by agents. Three
sections are wrapped in HTML comment markers so tooling can find them without
depending on heading text:

```
<!-- component-registry:start -->  ...  <!-- component-registry:end -->
<!-- verification:start -->        ...  <!-- verification:end -->
```

If the markers disappear, `find-component.mjs` exits `3` rather than pretending
there are no components. That distinction — "nothing found" versus "I cannot
tell" — is the whole point.

## The sections

| # | Section | Maintained when | Format |
| --- | --- | --- | --- |
| 0 | Update routing | Never changes | table |
| 1 | Project identity | Renaming the project | table |
| 2 | Tech stack | Any dependency change | table with exact pins |
| 3 | Commands | Any script change | table |
| 4 | Deployment | Any deploy-related change | table + limitations |
| 5 | Environment variables | Adding/removing a var | table |
| 6 | Routes & access control | Adding a route | table |
| 7 | Authorization | Touching a guard or policy | table + numbered rules |
| 8 | Component registry | Adding a component | marker-wrapped table |
| 9 | Design system | Any visual change | marker-wrapped tables |
| 10 | Conventions | Establishing a rule | numbered list |
| 11 | Change log | Every change | append-only log |
| 12 | Verification | Running the gate | marker-wrapped YAML |

## §8 Component registry

The anti-duplication mechanism. Columns: `Name | Kind | Path | Purpose | Tags`.

- `Kind` is a closed set: `ui`, `layout`, `app`, `admin`.
- `Tags` are comma-separated and used for fuzzy search by `find-component.mjs`.
- Rows are **never deleted** — strike through with a removal date. A deleted row
  loses the record that the component once existed, which is exactly the
  context someone needs when they wonder why nothing similar was built.

`admin`-kind components are import-fenced: they may only be referenced from
admin paths, enforced by `check-isolation.mjs`.

## §9 Design system

Stores literal values so a diff is meaningful. If the table says `--primary` is
`#0F2A5C` and someone changes the CSS to something else, the table is now wrong
and review will notice.

**Order of operations:** change `src/app/globals.css` first, then this table.
`check-design.mjs` asserts that every `--color-brand-*` in the CSS has a row
here and vice versa — a bijection, in both directions.

Typography is recorded as a token (`--font-sans` → Inter via `next/font`), not as
a font file. Components reference `font-sans`; nothing references Inter by name.

## §11 Change log

Append-only, newest last. Never rewrite history.

```
### 2026-12-04 — feat: add invoice export
- **Files:** src/app/(admin)/admin/invoices/page.tsx, src/lib/csv.ts
- **Why:** finance needs a monthly CSV; they were exporting by hand.
- **Impact:** new table `invoices` is admin-only; user role gets no policy.
```

Types: `feat`, `fix`, `refactor`, `chore`, `docs`, `security`, `deps`.

The `Impact` line is the one that earns its keep — it is where you record the
constraint a future agent would otherwise violate.

## §12 Verification

```yaml
status: PASS | FAIL | STALE
target: vercel | docker | cloudflare
verified_at: 2026-12-04T09:12:00.000Z
tool: nextjs-supabase-starter
lint: pass
design: pass
isolation: pass
typecheck: pass
build: pass
```

Rules:

1. **The first action of any code change is `status: STALE`.** A stale stamp is
   not a failure; a wrong `PASS` is.
2. Only `scripts/verify-project.mjs` writes `PASS`, and only after every command
   exits zero.
3. `target` is required and singular. A `PASS` for Vercel says nothing about
   Cloudflare, and pretending otherwise is how a broken Worker ships.
4. Never hand-edit the stamp to `PASS`.

## Keeping it honest

The document is only worth reading if it is current. Two mechanical guards help:

- `pnpm lint:design` catches CSS/table drift.
- `pnpm lint:isolation` catches code that contradicts §7.

Neither can catch a stale change log. That is a review responsibility: if a diff
touches code without touching §11, ask why.
