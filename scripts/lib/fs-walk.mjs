import { readFileSync, readdirSync } from "node:fs";
import { join, sep } from "node:path";

/**
 * Dependency-free recursive file walker shared by the lint scripts.
 *
 * Written against Node built-ins only, so these scripts work on a fresh clone
 * before `pnpm install` — which matters, because you want to lint the boundary
 * even when the dependency tree is broken.
 */

export const DEFAULT_IGNORE_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  ".open-next",
  ".turbo",
  ".vercel",
  ".wrangler",
  "dist",
  "build",
  "out",
  "coverage",
]);

export const DEFAULT_EXTS = [".ts", ".tsx", ".js", ".jsx", ".mjs"];

/** Normalise to forward slashes so path checks behave the same on Windows. */
export function toPosix(path) {
  return path.split(sep).join("/");
}

/**
 * @param {string} root absolute or relative directory
 * @param {{ exts?: string[], ignoreDirs?: Set<string>, ignorePaths?: string[] }} options
 *   `ignorePaths` are suffix matches against the posix-normalised path.
 * @returns {string[]} absolute-ish paths, sorted
 */
export function walk(root, options = {}) {
  const exts = options.exts ?? DEFAULT_EXTS;
  const ignoreDirs = options.ignoreDirs ?? DEFAULT_IGNORE_DIRS;
  const ignorePaths = options.ignorePaths ?? [];

  const results = [];
  const stack = [root];

  while (stack.length > 0) {
    const dir = stack.pop();
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      continue; // unreadable or missing directory
    }

    for (const entry of entries) {
      const full = join(dir, entry.name);
      const posix = toPosix(full);

      if (entry.isDirectory()) {
        if (ignoreDirs.has(entry.name)) continue;
        stack.push(full);
        continue;
      }

      if (!entry.isFile()) continue;
      if (!exts.some((ext) => entry.name.endsWith(ext))) continue;
      if (ignorePaths.some((suffix) => posix.endsWith(suffix))) continue;

      results.push(full);
    }
  }

  return results.sort();
}

/** Read a file, returning "" if it cannot be read. */
export function readText(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
}
