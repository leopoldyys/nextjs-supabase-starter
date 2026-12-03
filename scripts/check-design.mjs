#!/usr/bin/env node
/**
 * check-design.mjs — keeps the design system from leaking.
 *
 *   node scripts/check-design.mjs                 # scan src/, all rules
 *   node scripts/check-design.mjs src/app         # scan a subtree
 *   node scripts/check-design.mjs --staged        # only files staged in git
 *   node scripts/check-design.mjs --no-tokens     # skip the token drift check
 *   node scripts/check-design.mjs --json
 *
 * Why this exists: "use the tokens" is a rule every agent agrees with and no
 * agent follows under pressure. A hex code typed from muscle memory is invisible
 * in review and becomes a colour that ignores dark mode. This makes it visible.
 *
 * Exit: 0 clean, 1 errors, 3 AGENTS.md / globals.css missing.
 */

import { execSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { columnOf, createReport, EXIT } from "./lib/lint-report.mjs";
import { readText, toPosix, walk } from "./lib/fs-walk.mjs";

const report = createReport("check-design");

/* ---------------------------------------------------------------------------
 * Rules
 * -------------------------------------------------------------------------*/

const RULES = [
  {
    id: "hex-color",
    pattern: /(?<![&\w#])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g,
    message: (match) =>
      `Hardcoded colour "${match}". Use a semantic token (bg-primary, text-muted-foreground, border).`,
    hint: "If the shade is genuinely missing, add a ramp step in globals.css first.",
  },
  {
    id: "color-fn",
    pattern: /\b(?:rgba?|hsla?|oklch|oklab|lab|lch|color-mix)\s*\(/g,
    message: (match) => `Raw colour function "${match.trim()}". Colours belong in globals.css.`,
    hint: "Define a token, then use the utility class.",
  },
  {
    id: "arbitrary-color",
    pattern: /\[(?:#|(?:rgba?|hsla?|oklch|oklab)\()/g,
    message: () => `Arbitrary colour value in a utility class. Use a token instead.`,
    hint: "text-[#0F2A5C] → text-primary. bg-[oklch(...)] → bg-card.",
  },
  {
    id: "arbitrary-length",
    pattern: /\b[a-z][a-z0-9:-]*-\[\d*\.?\d+(?:px|rem|em|%|vh|vw|ch)\]/g,
    message: (match) =>
      `Arbitrary length "${match}". Use the spacing or radius scale so rhythm stays consistent.`,
    hint: "p-[13px] → p-3. If a value is genuinely off-scale, add it to the theme.",
  },
  {
    id: "raw-palette",
    pattern:
      /\b(?:bg|text|border|ring|fill|stroke|from|via|to|shadow|outline|divide|decoration|caret|accent)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/g,
    message: (match) =>
      `Tailwind palette class "${match}". It is theme-blind: correct in light mode, often unreadable in dark.`,
    hint: "bg-blue-500 → bg-primary. text-gray-500 → text-muted-foreground.",
  },
  {
    id: "inline-color-style",
    pattern: /style=\{\{[^}]*(?:color|background|borderColor|fill|stroke)/g,
    message: () => `Inline colour style. It cannot respond to the theme.`,
    hint: "Use a utility class bound to a token.",
  },
  {
    id: "inline-font",
    pattern: /style=\{\{[^}]*font/g,
    message: () => `Inline font style. Typography is defined once in globals.css.`,
    hint: "Use font-sans / font-mono.",
  },
];

/** Paths where literals are legitimate: vendored source and the token file. */
const EXCLUDED = [
  "src/components/ui/", // vendored shadcn primitives
  "src/app/globals.css", // THE token file
  ".test.",
  ".spec.",
  "src/types/",
];

const ESCAPE = "design-lint-ignore";

/* ---------------------------------------------------------------------------
 * Argument handling
 * -------------------------------------------------------------------------*/

const argv = process.argv.slice(2);
const json = argv.includes("--json");
const staged = argv.includes("--staged");
const checkTokens = !argv.includes("--no-tokens");
const explicitPaths = argv.filter((arg) => !arg.startsWith("--"));

/* ---------------------------------------------------------------------------
 * Token drift
 * -------------------------------------------------------------------------*/

function checkTokenDrift() {
  const cssPath = resolve(process.cwd(), "src/app/globals.css");
  const agentsPath = resolve(process.cwd(), "AGENTS.md");

  if (!existsSync(cssPath) || !existsSync(agentsPath)) {
    process.stderr.write(
      `error  Cannot check token drift: expected src/app/globals.css and AGENTS.md.\n`,
    );
    process.exit(EXIT.MISSING);
  }

  const brand = (source) =>
    new Set((source.match(/--color-brand-\d+/g) ?? []).map((token) => token.trim()));

  const inCss = brand(readText(cssPath));
  const inDocs = brand(readText(agentsPath));

  for (const token of inCss) {
    if (!inDocs.has(token)) {
      report.error(
        "token-drift",
        toPosix(cssPath),
        null,
        null,
        `${token} is defined in globals.css but has no row in AGENTS.md §9.`,
        "A token nobody documents is a token nobody reuses. Add the row.",
      );
    }
  }

  for (const token of inDocs) {
    if (!inCss.has(token)) {
      report.error(
        "token-drift",
        "AGENTS.md",
        null,
        null,
        `${token} is documented in AGENTS.md §9 but does not exist in globals.css.`,
        "Either add it to the theme or remove the row — do not leave them out of sync.",
      );
    }
  }
}

/* ---------------------------------------------------------------------------
 * Scan
 * -------------------------------------------------------------------------*/

function collectFiles() {
  if (staged) {
    try {
      const output = execSync("git diff --cached --name-only --diff-filter=ACMR", {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      });
      return output
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => /\.(tsx?|jsx?|mjs)$/.test(line))
        .map((line) => resolve(process.cwd(), line))
        .filter((file) => existsSync(file));
    } catch {
      process.stderr.write("warn   --staged used outside a git repository; scanning src/.\n");
    }
  }

  const roots = explicitPaths.length > 0 ? explicitPaths : ["src"];
  const files = [];
  for (const root of roots) {
    const absolute = resolve(process.cwd(), root);
    if (!existsSync(absolute)) continue;

    // Accept individual files as well as directories. Silently scanning zero
    // files when handed a file path is the worst kind of lint result: a green
    // tick that proves nothing.
    if (statSync(absolute).isFile()) {
      files.push(absolute);
      continue;
    }

    files.push(...walk(absolute, { exts: [".ts", ".tsx", ".js", ".jsx", ".mjs"] }));
  }
  return files;
}

function scan() {
  const files = collectFiles();
  let scanned = 0;

  for (const file of files) {
    const posix = toPosix(file);
    if (EXCLUDED.some((excluded) => posix.includes(excluded))) continue;

    const source = readText(file);
    if (!source) continue;

    scanned += 1;
    const lines = source.split("\n");

    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];

      // Escape hatch works on the same line or the line directly above it,
      // because a trailing comment after a long JSX attribute is unreadable
      // and Prettier will often move it anyway.
      if (line.includes(ESCAPE)) continue;
      if (index > 0 && lines[index - 1].includes(ESCAPE)) continue;

      for (const rule of RULES) {
        rule.pattern.lastIndex = 0;
        const column = columnOf(line, rule.pattern);
        if (column === null) continue;

        rule.pattern.lastIndex = 0;
        const match = rule.pattern.exec(line);

        report.error(
          rule.id,
          toPosix(file),
          index + 1,
          column,
          rule.message(match ? match[0] : ""),
          rule.hint,
        );
      }
    }
  }

  return scanned;
}

const scanned = scan();
if (checkTokens) checkTokenDrift();

report.print({
  json,
  summary: `Design tokens consistent across ${scanned} file(s).`,
});

process.exit(report.exitCode());
