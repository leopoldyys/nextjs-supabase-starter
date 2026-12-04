#!/usr/bin/env node
/**
 * scaffold.mjs — copy the bundled template into an empty directory.
 *
 *   node scripts/scaffold.mjs --name "Acme App" --dir ./acme --supabase cloud
 *   node scripts/scaffold.mjs --name Acme --dir . --supabase self-hosted --saas
 *
 * Design notes:
 *
 * - Deterministic. The template is a complete, buildable project; this script
 *   copies it and fills in names. It never runs `create-next-app`, so two runs
 *   a month apart produce the same tree.
 *
 * - Refuses to touch a directory that already has content, unless --force. The
 *   failure mode this prevents is scaffolding over somebody's work, which is
 *   unrecoverable and has happened to everyone once.
 *
 * - All filesystem work is in Node, not bash, so the same code path runs on
 *   Windows, macOS and Linux.
 *
 * Exit: 0 success, 1 failure, 2 usage.
 */

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, parse, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL_ROOT = resolve(HERE, "..");
const TEMPLATE = join(SKILL_ROOT, "assets", "template");

/** Copied into the generated project so the rules work without the skill. */
const PROJECT_SCRIPTS = [
  "verify-project.mjs",
  "doctor.mjs",
  "find-component.mjs",
  "check-design.mjs",
  "check-isolation.mjs",
];
const PROJECT_SCRIPT_LIBS = ["fs-walk.mjs", "lint-report.mjs"];

const NEVER_COPY = new Set([
  "node_modules",
  ".next",
  ".open-next",
  ".turbo",
  ".vercel",
  ".wrangler",
  "cloudflare-env.d.ts",
  "next-env.d.ts",
  ".env.local",
]);

/** Entries that do not count as "content" when checking emptiness. */
const HARMLESS = new Set([
  ".git",
  ".gitignore",
  ".gitattributes",
  ".DS_Store",
  "Thumbs.db",
  "desktop.ini",
  ".vscode",
  ".idea",
  ".env.local",
]);

const SUPABASE_MODES = ["cloud", "self-hosted", "local"];

/* ---------------------------------------------------------------------------
 * Arguments
 * -------------------------------------------------------------------------*/

function usage(message) {
  if (message) process.stderr.write(`${message}\n\n`);
  process.stderr.write(
    [
      "Usage: node scripts/scaffold.mjs --name <name> --dir <path> --supabase <mode> [options]",
      "",
      "Required:",
      "  --name <string>        Display name, e.g. \"Acme App\"",
      "  --dir <path>           Target directory (created if missing; must be empty)",
      "  --supabase <mode>      cloud | self-hosted | local",
      "",
      "Options:",
      "  --saas / --no-saas     Include multi-tenancy and super_admin (default: off)",
      "  --targets <list>       Comma list of deploy targets (default: vercel,coolify,cloudflare)",
      "  --description <text>   One-line project description",
      "  --supabase-url <url>   Pre-fill NEXT_PUBLIC_SUPABASE_URL",
      "  --anon-key <key>       Pre-fill NEXT_PUBLIC_SUPABASE_ANON_KEY",
      "  --force                Write into a non-empty directory (never deletes)",
      "  --no-install           Skip pnpm install",
      "  --no-git               Skip git init",
      "  --json                 Machine-readable result",
      "",
      "Exit: 0 success, 1 failure, 2 usage",
    ].join("\n") + "\n",
  );
  process.exit(2);
}

function parseArgs(argv) {
  const args = {
    name: null,
    dir: null,
    supabase: null,
    saas: false,
    targets: "vercel,coolify,cloudflare",
    description: null,
    supabaseUrl: null,
    anonKey: null,
    force: false,
    install: true,
    git: true,
    json: false,
  };

  const need = (index, flag) => {
    const value = argv[index];
    if (!value || value.startsWith("--")) usage(`${flag} requires a value.`);
    return value;
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
      case "--name":
        args.name = need(++i, arg);
        break;
      case "--dir":
        args.dir = need(++i, arg);
        break;
      case "--supabase":
        args.supabase = need(++i, arg).toLowerCase();
        break;
      case "--saas":
        args.saas = true;
        break;
      case "--no-saas":
        args.saas = false;
        break;
      case "--targets":
        args.targets = need(++i, arg);
        break;
      case "--description":
        args.description = need(++i, arg);
        break;
      case "--supabase-url":
        args.supabaseUrl = need(++i, arg);
        break;
      case "--anon-key":
        args.anonKey = need(++i, arg);
        break;
      case "--force":
        args.force = true;
        break;
      case "--no-install":
        args.install = false;
        break;
      case "--no-git":
        args.git = false;
        break;
      case "--json":
        args.json = true;
        break;
      case "--help":
      case "-h":
        usage();
        break;
      default:
        usage(`Unknown option: ${arg}`);
    }
  }

  if (!args.name) usage("--name is required.");
  if (!args.dir) usage("--dir is required.");
  if (!args.supabase) usage("--supabase is required (cloud | self-hosted | local).");
  if (!SUPABASE_MODES.includes(args.supabase)) {
    usage(`--supabase must be one of: ${SUPABASE_MODES.join(", ")}`);
  }

  return args;
}

/* ---------------------------------------------------------------------------
 * Helpers
 * -------------------------------------------------------------------------*/

function slugify(name) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function fail(message, hint) {
  process.stderr.write(`\nerror  ${message}\n`);
  if (hint) process.stderr.write(`       ${hint}\n`);
  process.stderr.write("\n");
  process.exit(1);
}

/**
 * True when `child` is `parent` or lives beneath it.
 *
 * Windows: two paths on different drives share no relative path, and
 * `relative()` signals that by returning an absolute path. That is "not
 * inside", not "inside" — getting this backwards makes the skill refuse to
 * scaffold from a skill checkout on C: into a project on E:.
 */
function isInside(child, parent) {
  const target = resolve(child);
  const base = resolve(parent);

  // Compare roots up front so the cross-drive case is stated outright rather
  // than inferred from relative()'s return shape.
  if (parse(target).root.toLowerCase() !== parse(base).root.toLowerCase()) return false;

  const rel = relative(base, target);
  // ".." and "..\x" are outside. "..foo" is a sibling that merely starts with
  // dots, so match ".." as a whole segment, never as a prefix.
  return rel === "" || (rel !== ".." && !rel.startsWith(`..${sep}`));
}

function ensureNodeVersion() {
  const major = Number.parseInt(process.versions.node.split(".")[0], 10);
  if (Number.isNaN(major) || major < 22) {
    fail(
      `Node 22 or newer is required (found ${process.versions.node}).`,
      "The template targets Node 22 LTS and uses APIs absent from older versions.",
    );
  }
}

function pnpmVersion() {
  const result = spawnSync("pnpm", ["--version"], { encoding: "utf8", shell: true });
  if (result.status !== 0) return null;
  return result.stdout.trim();
}

/* ---------------------------------------------------------------------------
 * Placeholders
 * -------------------------------------------------------------------------*/

const PLACEHOLDERS = [
  "__PROJECT_NAME__",
  "__PROJECT_SLUG__",
  "__PROJECT_DESCRIPTION__",
  "__SAAS_FLAG__",
  "__SUPABASE_MODE__",
  "__DEPLOY_TARGETS__",
  "__GENERATED_AT__",
];

function replacePlaceholders(content, values) {
  let output = content;
  for (const token of PLACEHOLDERS) {
    if (output.includes(token)) {
      output = output.split(token).join(values[token]);
    }
  }
  return output;
}

/**
 * Remove SaaS-only blocks.
 *
 * Two marker styles, because the same convention is used in TypeScript block
 * comments and in HTML comments inside Markdown. A regex that handled only one
 * style silently left the other behind — which is exactly what happened the
 * first time this ran.
 */
function stripSaasBlocks(content) {
  return content
    .replace(/^[ \t]*\/\* saas:start \*\/[\s\S]*?\/\* saas:end \*\/[ \t]*\n?/gm, "")
    .replace(/^[ \t]*<!-- saas:start -->[\s\S]*?<!-- saas:end -->[ \t]*\n?/gm, "");
}

function isProbablyBinary(buffer) {
  const sample = buffer.subarray(0, 1024);
  for (const byte of sample) {
    if (byte === 0) return true;
  }
  return false;
}

/* ---------------------------------------------------------------------------
 * Main
 * -------------------------------------------------------------------------*/

const args = parseArgs(process.argv.slice(2));
ensureNodeVersion();

if (!existsSync(TEMPLATE)) {
  fail(
    `Template not found at ${TEMPLATE}`,
    "The skill is incomplete — assets/template/ must ship alongside scripts/.",
  );
}

const slug = slugify(args.name);
if (!slug) fail(`"${args.name}" does not contain any usable characters for a package name.`);

const targetDir = resolve(process.cwd(), args.dir);

/* ---- path safety -------------------------------------------------------- */

if (isInside(targetDir, TEMPLATE)) {
  fail(
    "Refusing to scaffold inside the skill's own template directory.",
    "Choose a directory outside the skill checkout.",
  );
}
if (isInside(TEMPLATE, targetDir)) {
  fail(
    "Refusing to scaffold into a directory that contains the skill itself.",
    "That would overwrite the template as it is being read.",
  );
}

/* ---- non-empty policy --------------------------------------------------- */

if (existsSync(targetDir)) {
  if (!statSync(targetDir).isDirectory()) {
    fail(`--dir points at a file: ${targetDir}`);
  }

  const blocking = readdirSync(targetDir).filter((entry) => !HARMLESS.has(entry));

  if (blocking.length > 0 && !args.force) {
    fail(
      `Target directory is not empty: ${targetDir}`,
      `Found: ${blocking.slice(0, 8).join(", ")}${blocking.length > 8 ? `, +${blocking.length - 8} more` : ""}\n` +
        `       This skill only scaffolds into an empty directory.\n` +
        `       Re-run with --force to merge into it (existing files are overwritten, never deleted).`,
    );
  }
} else {
  mkdirSync(targetDir, { recursive: true });
}

/* ---- copy --------------------------------------------------------------- */

const skipSaas = !args.saas;

cpSync(TEMPLATE, targetDir, {
  recursive: true,
  filter: (source) => {
    const name = source.split(/[\\/]/).pop() ?? "";
    if (NEVER_COPY.has(name)) return false;

    if (skipSaas) {
      const posix = source.split(sep).join("/");
      if (posix.endsWith("0003_saas_orgs.sql")) return false;
      if (posix.includes("/(admin)/admin/organizations")) return false;
    }

    return true;
  },
});

/* ---- project scripts ---------------------------------------------------- */

const targetScripts = join(targetDir, "scripts");
mkdirSync(join(targetScripts, "lib"), { recursive: true });

for (const script of PROJECT_SCRIPTS) {
  const from = join(SKILL_ROOT, "scripts", script);
  if (existsSync(from)) cpSync(from, join(targetScripts, script));
}
for (const lib of PROJECT_SCRIPT_LIBS) {
  const from = join(SKILL_ROOT, "scripts", "lib", lib);
  if (existsSync(from)) cpSync(from, join(targetScripts, "lib", lib));
}

/* ---- placeholders ------------------------------------------------------- */

const values = {
  __PROJECT_NAME__: args.name,
  __PROJECT_SLUG__: slug,
  __PROJECT_DESCRIPTION__:
    args.description ?? `${args.name} — a Next.js and Supabase application.`,
  __SAAS_FLAG__: args.saas ? "true" : "false",
  __SUPABASE_MODE__: args.supabase,
  __DEPLOY_TARGETS__: args.targets,
  __GENERATED_AT__: new Date().toISOString().slice(0, 10),
};

const textExtensions = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".json",
  ".jsonc",
  ".md",
  ".css",
  ".sql",
  ".toml",
  ".yaml",
  ".yml",
  ".example",
  ".npmrc",
  ".gitignore",
  ".gitattributes",
  ".dockerignore",
  ".prettierignore",
]);

function substituteTree(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);

    if (entry.isDirectory()) {
      if (NEVER_COPY.has(entry.name)) continue;
      substituteTree(full);
      continue;
    }

    if (!entry.isFile()) continue;

    const { size } = statSync(full);
    if (size > 1_000_000) continue;

    const buffer = readFileSync(full);
    if (isProbablyBinary(buffer)) continue;

    // Extension allowlist plus a few extension-less config files.
    const lower = entry.name.toLowerCase();
    const hasKnownExt = [...textExtensions].some((ext) => lower.endsWith(ext));
    const isKnownFile = ["dockerfile", "_headers", ".npmrc"].includes(lower);
    if (!hasKnownExt && !isKnownFile) continue;

    let content = buffer.toString("utf8");
    const before = content;

    if (skipSaas && (lower.endsWith(".ts") || lower.endsWith(".tsx") || lower.endsWith(".md"))) {
      content = stripSaasBlocks(content);
    }

    content = replacePlaceholders(content, values);

    if (content !== before) writeFileSync(full, content, "utf8");
  }
}

substituteTree(targetDir);

/* ---- package.json name -------------------------------------------------- */

const packageJsonPath = join(targetDir, "package.json");
if (existsSync(packageJsonPath)) {
  try {
    const pkg = JSON.parse(readFileSync(packageJsonPath, "utf8"));
    pkg.name = slug;
    pkg.description = values.__PROJECT_DESCRIPTION__;
    writeFileSync(packageJsonPath, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
  } catch {
    /* leave it alone; the placeholder pass already ran */
  }
}

/* ---- .env.local --------------------------------------------------------- */

const envExample = join(targetDir, ".env.example");
const envLocal = join(targetDir, ".env.local");

if (existsSync(envExample) && !existsSync(envLocal)) {
  let content = readFileSync(envExample, "utf8");

  if (args.supabaseUrl) {
    content = content.replace(/^NEXT_PUBLIC_SUPABASE_URL=.*$/m, `NEXT_PUBLIC_SUPABASE_URL=${args.supabaseUrl}`);
  }
  if (args.anonKey) {
    content = content.replace(
      /^NEXT_PUBLIC_SUPABASE_ANON_KEY=.*$/m,
      `NEXT_PUBLIC_SUPABASE_ANON_KEY=${args.anonKey}`,
    );
  }

  const todo =
    "\n# ---------------------------------------------------------------------------\n" +
    "# TODO — fill these in before `pnpm dev`\n" +
    "#   NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY are required.\n" +
    "#   SUPABASE_SERVICE_ROLE_KEY is optional and server-only.\n" +
    "#   Run `pnpm doctor` to verify connectivity once they are set.\n" +
    "# ---------------------------------------------------------------------------\n";

  writeFileSync(envLocal, content + todo, "utf8");
}

/* ---- install ------------------------------------------------------------ */

/** Non-fatal findings. Reported alongside `problems`, but never fail the run. */
const warnings = [];

let installed = false;
if (args.install) {
  const version = pnpmVersion();
  if (!version) {
    process.stderr.write(
      "warn   pnpm not found on PATH; skipping install.\n" +
        "       Install it with `corepack enable`, then run `pnpm install` yourself.\n",
    );
  } else {
    const result = spawnSync("pnpm", ["install"], {
      cwd: targetDir,
      // Piped under --json so the output can be inspected; inherited otherwise,
      // because watching the install is the only feedback a human gets.
      stdio: args.json ? "pipe" : "inherit",
      shell: true,
      encoding: "utf8",
    });
    installed = result.status === 0;

    // pnpm 10 refuses to run dependency build scripts it has not approved.
    // The template pre-approves what it needs, so this firing means a new
    // dependency arrived with a script — worth surfacing, not worth failing.
    const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
    if (/Ignored build scripts:/i.test(output)) {
      warnings.push(
        "pnpm skipped dependency build scripts. If a target fails to build, run `pnpm approve-builds` in the new directory.",
      );
    }

    if (!installed) {
      process.stderr.write("warn   pnpm install failed; run it manually in the new directory.\n");
    }
  }
}

/* ---- git ---------------------------------------------------------------- */

let gitInitialised = false;
if (args.git) {
  // No `shell: true` here. git is a real executable, and with a shell Node
  // joins argv unquoted — so a project name with a space ("Acme App") turned
  // the commit message into extra pathspecs and the commit failed silently.
  const git = spawnSync("git", ["init"], { cwd: targetDir, stdio: "pipe" });
  if (git.status === 0) {
    gitInitialised = true;
    spawnSync("git", ["add", "-A"], { cwd: targetDir, stdio: "pipe" });
    const commit = spawnSync(
      "git",
      ["commit", "-q", "-m", `chore: scaffold ${args.name} with nextjs-supabase-starter`],
      { cwd: targetDir, stdio: "pipe", encoding: "utf8" },
    );
    if (commit.status !== 0) {
      // Usually a missing user.name/user.email on a fresh machine.
      const detail = (commit.stderr ?? "").trim().split("\n").find(Boolean) ?? "unknown error";
      warnings.push(`git commit failed (${detail}). The repository is initialised but has no commit.`);
    }
  }
}

/* ---- verify ------------------------------------------------------------- */

const problems = [];

function scanForLeftoverPlaceholders(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (NEVER_COPY.has(entry.name)) continue;
      scanForLeftoverPlaceholders(full);
      continue;
    }
    if (!entry.isFile()) continue;

    const { size } = statSync(full);
    if (size > 1_000_000) continue;

    const buffer = readFileSync(full);
    if (isProbablyBinary(buffer)) continue;

    const content = buffer.toString("utf8");
    for (const token of PLACEHOLDERS) {
      if (content.includes(token)) problems.push(`${relative(targetDir, full)} still contains ${token}`);
    }
  }
}

scanForLeftoverPlaceholders(targetDir);

const agentsPath = join(targetDir, "AGENTS.md");
if (!existsSync(agentsPath)) {
  problems.push("AGENTS.md is missing — it is the point of this skill.");
} else {
  const agents = readFileSync(agentsPath, "utf8");
  if (!agents.includes("<!-- component-registry:start -->")) {
    problems.push("AGENTS.md is missing the component registry markers.");
  }
  if (!agents.includes("<!-- verification:start -->")) {
    problems.push("AGENTS.md is missing the verification markers.");
  }
}

if (existsSync(packageJsonPath)) {
  const pkg = JSON.parse(readFileSync(packageJsonPath, "utf8"));
  if (pkg.name !== slug) problems.push(`package.json name is "${pkg.name}", expected "${slug}".`);
}

const wranglerPath = join(targetDir, "wrangler.jsonc");
if (existsSync(wranglerPath)) {
  const wrangler = readFileSync(wranglerPath, "utf8");
  if (!wrangler.includes(`"name": "${slug}"`)) {
    problems.push("wrangler.jsonc name does not match the project slug.");
  }
}

/* ---- report ------------------------------------------------------------- */

if (args.json) {
  process.stdout.write(
    JSON.stringify(
      {
        ok: problems.length === 0,
        name: args.name,
        slug,
        dir: targetDir,
        supabase: args.supabase,
        saas: args.saas,
        installed,
        git: gitInitialised,
        warnings,
        problems,
      },
      null,
      2,
    ) + "\n",
  );
} else {
  process.stdout.write(`\nScaffolded ${args.name}\n`);
  process.stdout.write(`  directory   ${targetDir}\n`);
  process.stdout.write(`  package     ${slug}\n`);
  process.stdout.write(`  supabase    ${args.supabase}\n`);
  process.stdout.write(`  saas        ${args.saas ? "yes" : "no"}\n`);
  process.stdout.write(`  install     ${installed ? "done" : "skipped"}\n`);
  process.stdout.write(`  git         ${gitInitialised ? "initialised" : "skipped"}\n`);

  if (warnings.length > 0) {
    process.stdout.write("\nWarnings:\n");
    for (const warning of warnings) process.stdout.write(`  - ${warning}\n`);
  }

  if (problems.length > 0) {
    process.stdout.write("\nProblems:\n");
    for (const problem of problems) process.stdout.write(`  - ${problem}\n`);
  } else {
    process.stdout.write(
      "\nNext:\n" +
        "  1. Fill in .env.local (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY)\n" +
        "  2. pnpm doctor            # verify the connection\n" +
        "  3. pnpm dev               # then sign up at /signup\n" +
        "  4. Promote your account   # see supabase/seed.sql for the one-liner\n",
    );
  }
  process.stdout.write("\n");
}

process.exit(problems.length === 0 ? 0 : 1);
