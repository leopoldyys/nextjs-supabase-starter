#!/usr/bin/env node
/**
 * find-component.mjs — the component reuse lookup.
 *
 * Run this BEFORE creating a component. It is the mechanical half of the rule
 * in AGENTS.md §8; the written rule alone does not survive context pressure.
 *
 *   node scripts/find-component.mjs button
 *   node scripts/find-component.mjs --all
 *   node scripts/find-component.mjs "form input" --json
 *   node scripts/find-component.mjs --unregistered
 *
 * Exit codes
 *   0  match found  → reuse or extend it
 *   1  no match     → you may create one, and you must register it
 *   2  usage error
 *   3  AGENTS.md or the registry markers are missing/unparseable
 *      → REPAIR FIRST. A missing registry means nobody can find anything, and
 *        silently proceeding is how a codebase ends up with four Buttons.
 */

import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { EXIT } from "./lib/lint-report.mjs";
import { readText, toPosix, walk } from "./lib/fs-walk.mjs";

const START = "<!-- component-registry:start -->";
const END = "<!-- component-registry:end -->";

function usage(message) {
  if (message) process.stderr.write(`${message}\n\n`);
  process.stderr.write(
    [
      "Usage: node scripts/find-component.mjs <query> [options]",
      "",
      "Options:",
      "  --all             list every registered component",
      "  --unregistered    list .tsx files that are not in the registry",
      "  --kind <kind>     filter by kind: ui | layout | app | admin",
      "  --limit <n>       max results (default 20)",
      "  --json            machine-readable output",
      "",
      "Exit: 0 match, 1 no match, 2 usage, 3 registry missing",
    ].join("\n") + "\n",
  );
  process.exit(EXIT.USAGE);
}

function parseArgs(argv) {
  const args = { query: "", all: false, unregistered: false, kind: null, limit: 20, json: false };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--all") args.all = true;
    else if (arg === "--unregistered") args.unregistered = true;
    else if (arg === "--json") args.json = true;
    else if (arg === "--kind") args.kind = (argv[++i] ?? "").toLowerCase();
    else if (arg === "--limit") args.limit = Number.parseInt(argv[++i] ?? "20", 10) || 20;
    else if (arg === "--help" || arg === "-h") usage();
    else if (arg.startsWith("--")) usage(`Unknown option: ${arg}`);
    else args.query = args.query ? `${args.query} ${arg}` : arg;
  }

  return args;
}

function splitRow(line) {
  // | Name | Kind | Path | Purpose | Tags |
  const cells = line.split("|");
  if (cells.length < 7) return null;

  const clean = cells.slice(1, -1).map((cell) => cell.trim());
  const [name, kind, path, purpose, tags] = clean;

  // Skip the header row and the |---|---| separator.
  if (!name || /^name$/i.test(name) || /^-+$/.test(name.replace(/[:\s]/g, ""))) return null;
  if (!path || !path.includes("/")) return null;

  return {
    name: name.replace(/`/g, ""),
    kind: kind.replace(/`/g, "").toLowerCase(),
    path: path.replace(/`/g, ""),
    purpose,
    tags,
  };
}

function extractRegistry(agentsPath) {
  const source = readText(agentsPath);
  const start = source.indexOf(START);
  const end = source.indexOf(END);

  if (start === -1 || end === -1 || end < start) {
    process.stderr.write(
      `error  ${agentsPath} is missing the component registry markers.\n` +
        `       Expected ${START} and ${END}.\n\n` +
        `       Repair the markers before searching. Without them this tool cannot\n` +
        `       tell "no such component" apart from "registry is broken", and the\n` +
        `       difference is the whole point.\n`,
    );
    process.exit(EXIT.MISSING);
  }

  const block = source.slice(start + START.length, end);

  return block
    .split("\n")
    .map((line) => (line.trim().startsWith("|") ? splitRow(line) : null))
    .filter(Boolean);
}

function score(component, terms) {
  const haystack = {
    name: component.name.toLowerCase(),
    kind: component.kind.toLowerCase(),
    path: component.path.toLowerCase(),
    purpose: component.purpose.toLowerCase(),
    tags: component.tags.toLowerCase(),
  };

  let total = 0;
  for (const term of terms) {
    let termScore = 0;
    if (haystack.name === term) termScore += 100;
    else if (haystack.name.includes(term)) termScore += 50;
    if (haystack.tags.split(",").some((tag) => tag.trim().includes(term))) termScore += 25;
    if (haystack.purpose.includes(term)) termScore += 10;
    if (haystack.path.includes(term)) termScore += 5;
    total += termScore;
  }
  return total;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const agentsPath = resolve(process.cwd(), "AGENTS.md");

  if (!existsSync(agentsPath)) {
    process.stderr.write(
      `error  No AGENTS.md in ${process.cwd()}\n` +
        `       Run this from the project root. If the project has no AGENTS.md,\n` +
        `       create one from the template before writing any component.\n`,
    );
    process.exit(EXIT.MISSING);
  }

  const registry = extractRegistry(agentsPath);

  if (registry.length === 0) {
    process.stderr.write(
      `error  The component registry is empty.\n` +
        `       If this is a fresh project, that is expected — add the first row when\n` +
        `       you add the first component. If it is not, the table format is broken.\n`,
    );
    process.exit(EXIT.MISSING);
  }

  // ---- unregistered-file mode -------------------------------------------
  if (args.unregistered) {
    const registered = new Set(registry.map((component) => component.name.toLowerCase()));
    const files = walk(resolve(process.cwd(), "src"), { exts: [".tsx"] }).filter(
      (file) => !toPosix(file).includes("/components/ui/"),
    );

    const missing = files.filter((file) => {
      const base = toPosix(file)
        .split("/")
        .pop()
        .replace(/\.tsx$/, "")
        .toLowerCase();
      // kebab-case file, PascalCase registry name
      const pascal = base
        .split("-")
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join("");
      return !registered.has(pascal);
    });

    if (args.json) {
      process.stdout.write(JSON.stringify({ unregistered: missing }, null, 2) + "\n");
    } else if (missing.length === 0) {
      process.stdout.write("ok  Every component file is registered.\n");
    } else {
      process.stdout.write("Unregistered component files:\n");
      for (const file of missing) process.stdout.write(`  ${toPosix(file)}\n`);
    }

    process.exit(missing.length === 0 ? EXIT.OK : EXIT.ERRORS);
  }

  // ---- search ------------------------------------------------------------
  const terms = args.query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0 && !args.all) usage("A search term is required (or pass --all).");

  let results = registry;
  if (args.kind) results = results.filter((component) => component.kind === args.kind);

  if (!args.all) {
    results = results
      .map((component) => ({ component, score: score(component, terms) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.component);
  }

  results = results.slice(0, args.limit);

  if (args.json) {
    process.stdout.write(JSON.stringify({ query: args.query, results }, null, 2) + "\n");
    process.exit(results.length > 0 ? EXIT.OK : EXIT.ERRORS);
  }

  if (results.length === 0) {
    process.stdout.write(
      `No component matches "${args.query}".\n\n` +
        `  You may create one — then add a row to the registry in AGENTS.md §8\n` +
        `  in the same change. A component that is not registered does not exist.\n`,
    );
    process.exit(EXIT.ERRORS);
  }

  process.stdout.write(
    `${results.length} match(es) for "${args.query}" — reuse or extend before creating:\n\n`,
  );

  const nameWidth = Math.max(...results.map((r) => r.name.length), 4);
  const kindWidth = Math.max(...results.map((r) => r.kind.length), 4);

  for (const component of results) {
    process.stdout.write(
      `  ${component.name.padEnd(nameWidth)}  ${component.kind.padEnd(kindWidth)}  ${component.path}\n`,
    );
    process.stdout.write(`  ${" ".repeat(nameWidth)}  ${" ".repeat(kindWidth)}  ${component.purpose}\n\n`);
  }

  process.exit(EXIT.OK);
}

main();
