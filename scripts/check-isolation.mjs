#!/usr/bin/env node
/**
 * check-isolation.mjs — keeps admin code out of user surfaces.
 *
 *   node scripts/check-isolation.mjs
 *   node scripts/check-isolation.mjs --json
 *
 * This is layer 3 of the authorization contract. It is NOT a security boundary
 * and cannot be: a determined caller can always POST to a server action. What
 * it does is make the two mistakes that actually happen in practice impossible
 * to merge:
 *
 *   1. Admin code imported into a user-facing route, which ships admin UI (and
 *      sometimes admin queries) to users who cannot render it.
 *   2. A server action in an admin path with no guard, which is exploitable by
 *      anyone who reads the action id out of the client bundle.
 *
 * Exit: 0 clean, 1 errors.
 */

import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { createReport, EXIT } from "./lib/lint-report.mjs";
import { readText, toPosix, walk } from "./lib/fs-walk.mjs";

const report = createReport("check-isolation");
const json = process.argv.includes("--json");

/** Directories allowed to import admin-only modules. */
const ADMIN_ROOTS = ["src/app/(admin)/", "src/components/admin/", "src/lib/admin/"];

const ADMIN_IMPORTS = [/@\/components\/admin/, /@\/lib\/admin/, /components\/admin\//, /lib\/admin\//];

/** A guard call, as it appears in real code. */
const GUARD = /\b(?:requireRole|requireSuperAdmin|requireUser)\s*\(/;

/** How many lines into a function body to look for the guard. */
const GUARD_WINDOW = 12;

function isAdminPath(posix) {
  return ADMIN_ROOTS.some((root) => posix.includes(root));
}

function collectFiles() {
  const src = resolve(process.cwd(), "src");
  if (!existsSync(src)) {
    process.stderr.write(`error  No src/ directory in ${process.cwd()}\n`);
    process.exit(EXIT.MISSING);
  }
  return walk(src, { exts: [".ts", ".tsx"] });
}

const files = collectFiles();

for (const file of files) {
  const posix = toPosix(file);
  const source = readText(file);
  if (!source) continue;

  /* ---- rule: import-admin-from-public --------------------------------- */
  if (!isAdminPath(posix)) {
    const lines = source.split("\n");
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      if (!/^\s*(?:import|export)\b/.test(line) && !/from\s+["']/.test(line)) continue;
      if (!ADMIN_IMPORTS.some((pattern) => pattern.test(line))) continue;
      // A type-only import still couples the modules; flag it too.
      report.error(
        "import-admin-from-public",
        posix,
        index + 1,
        1,
        `Admin-only module imported outside the admin area: ${line.trim()}`,
        "Move the shared part into src/components/app or src/lib, or move this file under (admin).",
      );
    }
  }

  /* ---- rule: service-role-in-client ----------------------------------- */
  if (/^\s*["']use client["']/.test(source) && /@\/lib\/supabase\/admin/.test(source)) {
    const line = source.split("\n").findIndex((l) => /@\/lib\/supabase\/admin/.test(l)) + 1;
    report.error(
      "service-role-in-client",
      posix,
      line || 1,
      1,
      "Client Component imports the service-role client. That key bypasses all RLS and would be shipped to the browser.",
      "Use src/lib/supabase/client.ts (anon key) instead.",
    );
  }

  /* ---- rule: unguarded-server-action ---------------------------------- */
  if (isAdminPath(posix) && /["']use server["']/.test(source)) {
    const lines = source.split("\n");

    for (let index = 0; index < lines.length; index += 1) {
      const match = /^\s*export\s+async\s+function\s+([A-Za-z0-9_]+)/.exec(lines[index]);
      if (!match) continue;

      const body = lines.slice(index, index + GUARD_WINDOW).join("\n");
      if (GUARD.test(body)) continue;

      report.error(
        "unguarded-server-action",
        posix,
        index + 1,
        1,
        `Server Action "${match[1]}()" has no requireRole()/requireSuperAdmin() call in its first ${GUARD_WINDOW} lines.`,
        "A server action is a POST endpoint; the route layout never runs for it. Guard it explicitly.",
      );
    }
  }

  /* ---- rule: unguarded-api-route (warn) ------------------------------- */
  if (posix.includes("/app/api/admin/") && posix.endsWith("route.ts")) {
    if (!GUARD.test(source)) {
      report.warn(
        "unguarded-api-route",
        posix,
        1,
        1,
        "Route handler under /api/admin has no guard call.",
        "Admin route handlers are reachable directly; call requireRole() at the top.",
      );
    }
  }
}

report.print({
  json,
  summary: `Authorization boundaries intact across ${files.length} file(s).`,
});

process.exit(report.exitCode());
