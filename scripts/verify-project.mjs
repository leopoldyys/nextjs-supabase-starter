#!/usr/bin/env node
/**
 * verify-project.mjs — the only thing allowed to write `status: PASS`.
 *
 *   node scripts/verify-project.mjs --target vercel
 *   node scripts/verify-project.mjs --target cloudflare --skip-build
 *
 * Runs the gate, then stamps AGENTS.md §12 with the result.
 *
 * Why a script owns the stamp: a human (or an agent) marking its own work as
 * verified is the single least reliable signal in a codebase. This can only
 * write PASS after every command has exited zero, and it always records which
 * target it actually proved — a PASS for Vercel says nothing about Cloudflare.
 *
 * Exit: 0 gate passed, 1 gate failed.
 */

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const START = "<!-- verification:start -->";
const END = "<!-- verification:end -->";

const TARGETS = {
  vercel: "build:vercel",
  docker: "build:docker",
  cloudflare: "build:cf",
};

const argv = process.argv.slice(2);
const targetIndex = argv.indexOf("--target");
const target = targetIndex === -1 ? null : argv[targetIndex + 1];
const skipBuild = argv.includes("--skip-build");
const quiet = argv.includes("--quiet");

if (!target || !TARGETS[target]) {
  process.stderr.write(
    `error  --target is required and must be one of: ${Object.keys(TARGETS).join(", ")}\n\n` +
      `       The stamp records which target was proven. There is no default,\n` +
      `       because "it built" without saying for what is not evidence.\n`,
  );
  process.exit(2);
}

function run(label, command, args) {
  if (!quiet) process.stdout.write(`\n▸ ${label}: ${command} ${args.join(" ")}\n`);
  const result = spawnSync(command, args, {
    stdio: quiet ? "pipe" : "inherit",
    shell: true, // resolves pnpm.cmd on Windows
    encoding: "utf8",
  });
  return { ok: result.status === 0, status: result.status };
}

const steps = [
  { key: "lint", label: "ESLint", command: "pnpm", args: ["lint"] },
  { key: "design", label: "Design tokens", command: "pnpm", args: ["lint:design"] },
  { key: "isolation", label: "Authorization boundaries", command: "pnpm", args: ["lint:isolation"] },
  { key: "typecheck", label: "TypeScript", command: "pnpm", args: ["typecheck"] },
];

if (!skipBuild) {
  steps.push({
    key: "build",
    label: `Build (${target})`,
    command: "pnpm",
    args: [TARGETS[target]],
  });
}

const results = {};
let failedAt = null;

for (const step of steps) {
  const { ok } = run(step.label, step.command, step.args);
  results[step.key] = ok ? "pass" : "fail";
  if (!ok && !failedAt) failedAt = step.key;
}

if (skipBuild) results.build = "skipped";

const status = failedAt ? "FAIL" : "PASS";

/* ---------------------------------------------------------------------------
 * Stamp
 * -------------------------------------------------------------------------*/

const agentsPath = resolve(process.cwd(), "AGENTS.md");

if (!existsSync(agentsPath)) {
  process.stderr.write("error  AGENTS.md not found; cannot record the result.\n");
  process.exit(1);
}

const source = readFileSync(agentsPath, "utf8");
const start = source.indexOf(START);
const end = source.indexOf(END);

if (start === -1 || end === -1 || end < start) {
  process.stderr.write(
    `error  AGENTS.md is missing the verification markers (${START} / ${END}).\n` +
      `       Restore them rather than deleting the section — the stamp is how the\n` +
      `       next person knows whether to trust the last change.\n`,
  );
  process.exit(1);
}

const stamp = [
  START,
  "```yaml",
  `status: ${status}`,
  `target: ${target}`,
  `verified_at: ${new Date().toISOString()}`,
  "tool: nextjs-supabase-starter",
  `lint: ${results.lint}`,
  `design: ${results.design}`,
  `isolation: ${results.isolation}`,
  `typecheck: ${results.typecheck}`,
  `build: ${results.build}`,
  "```",
  END,
].join("\n");

const next = source.slice(0, start) + stamp + source.slice(end + END.length);
writeFileSync(agentsPath, next, "utf8");

/* ---------------------------------------------------------------------------
 * Report
 * -------------------------------------------------------------------------*/

if (!quiet) {
  process.stdout.write("\n" + "─".repeat(60) + "\n");
  for (const step of steps) {
    const mark = results[step.key] === "pass" ? "pass" : "FAIL";
    process.stdout.write(`  ${mark.padEnd(6)} ${step.label}\n`);
  }
  process.stdout.write("─".repeat(60) + "\n");
}

if (status === "PASS") {
  process.stdout.write(
    `\nAGENTS.md §12 stamped PASS for target "${target}".\n` +
      (skipBuild
        ? "Build was skipped — the stamp says so. Re-run without --skip-build before shipping.\n"
        : `Only "${target}" is proven. The other targets need their own run.\n`),
  );
  process.exit(0);
}

process.stdout.write(
  `\nAGENTS.md §12 stamped FAIL (first failing step: ${failedAt}).\n` +
    `Fix it and re-run — do not hand-edit the stamp to say PASS.\n`,
);
process.exit(1);
