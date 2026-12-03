/**
 * Shared reporting for the lint scripts: issue collection, formatting and the
 * exit-code contract.
 *
 * Exit codes are stable and documented in AGENTS.md so a coding agent can
 * branch on them:
 *   0  clean
 *   1  errors found
 *   2  usage error
 *   3  required project file missing or unparseable
 */

export const EXIT = {
  OK: 0,
  ERRORS: 1,
  USAGE: 2,
  MISSING: 3,
};

const COLOURS = {
  red: "\u001b[31m",
  yellow: "\u001b[33m",
  dim: "\u001b[2m",
  bold: "\u001b[1m",
  reset: "\u001b[0m",
};

/** Colour only when stdout is a TTY, so piped output stays parseable. */
function paint(text, colour) {
  if (!process.stdout.isTTY) return text;
  return `${COLOURS[colour] ?? ""}${text}${COLOURS.reset}`;
}

export function createReport(toolName) {
  const issues = [];

  function add(severity, rule, file, line, col, message, hint) {
    issues.push({ severity, rule, file, line, col, message, hint });
  }

  return {
    tool: toolName,

    error(rule, file, line, col, message, hint) {
      add("error", rule, file, line, col, message, hint);
    },

    warn(rule, file, line, col, message, hint) {
      add("warn", rule, file, line, col, message, hint);
    },

    get issues() {
      return issues;
    },

    get errorCount() {
      return issues.filter((issue) => issue.severity === "error").length;
    },

    get warnCount() {
      return issues.filter((issue) => issue.severity === "warn").length;
    },

    exitCode() {
      return this.errorCount > 0 ? EXIT.ERRORS : EXIT.OK;
    },

    print({ json = false, summary } = {}) {
      if (json) {
        process.stdout.write(
          JSON.stringify(
            {
              tool: toolName,
              ok: this.errorCount === 0,
              errors: this.errorCount,
              warnings: this.warnCount,
              issues,
            },
            null,
            2,
          ) + "\n",
        );
        return;
      }

      for (const issue of issues) {
        const location =
          issue.line != null ? `${issue.file}:${issue.line}:${issue.col ?? 1}` : issue.file;
        const label = issue.severity === "error" ? paint("error", "red") : paint("warn", "yellow");
        process.stdout.write(`${label}  ${paint(location, "dim")}  ${issue.message}\n`);
        process.stdout.write(`       ${paint(issue.rule, "dim")}\n`);
        if (issue.hint) process.stdout.write(`       ${paint(issue.hint, "dim")}\n`);
      }

      if (issues.length === 0) {
        process.stdout.write(`${paint("ok", "dim")}  ${summary ?? "No issues found."}\n`);
      } else {
        process.stdout.write(
          `\n${this.errorCount} error(s), ${this.warnCount} warning(s) in ${toolName}\n`,
        );
      }
    },
  };
}

/** Column (1-based) of the first match of `regex` on `line`, or null. */
export function columnOf(line, regex) {
  const match = regex.exec(line);
  if (!match) return null;
  return match.index + 1;
}
