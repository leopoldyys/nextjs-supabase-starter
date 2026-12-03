#!/usr/bin/env node
/**
 * doctor.mjs — diagnoses the two failures that account for most "it builds but
 * nothing works" reports.
 *
 *   node scripts/doctor.mjs
 *
 *   1. Missing or malformed environment variables.
 *   2. Supabase unreachable from this machine, or reachable only from the
 *      server (the self-hosted trap: `http://kong:8000` resolves inside a
 *      compose network and nowhere else, but this value is compiled into the
 *      browser bundle).
 *
 * Exit: 0 healthy, 1 problems found.
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const REQUIRED = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"];

function loadEnvFile(name) {
  const path = resolve(process.cwd(), name);
  if (!existsSync(path)) return null;

  const values = {};
  for (const rawLine of readFileSync(path, "utf8").split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

function jwtRole(token) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = payload.padEnd(Math.ceil(payload.length / 4) * 4, "=");
    const parsed = JSON.parse(Buffer.from(padded, "base64").toString("utf8"));
    return typeof parsed.role === "string" ? parsed.role : null;
  } catch {
    return null;
  }
}

function isLoopback(hostname) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

const problems = [];
const notes = [];

process.stdout.write("\nSupabase doctor\n───────────────\n");

const file = loadEnvFile(".env.local") ?? loadEnvFile(".env");
if (!file) {
  problems.push(
    "No .env.local found. Copy .env.example to .env.local and fill in the Supabase values.",
  );
} else {
  process.stdout.write(`env file      .env.local / .env loaded\n`);
}

const env = { ...(file ?? {}), ...process.env };

for (const key of REQUIRED) {
  if (!env[key]) problems.push(`${key} is missing or empty.`);
}

const url = env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (url) {
  let parsed = null;
  try {
    parsed = new URL(url);
  } catch {
    problems.push(`NEXT_PUBLIC_SUPABASE_URL is not a valid URL: ${url}`);
  }

  if (parsed) {
    process.stdout.write(`supabase url  ${parsed.origin}\n`);

    if (!isLoopback(parsed.hostname) && parsed.protocol !== "https:") {
      problems.push(
        `NEXT_PUBLIC_SUPABASE_URL uses ${parsed.protocol} for a remote host. Browsers block mixed content, and so will auth.`,
      );
    }

    if (parsed.hostname === "kong" || parsed.hostname === "supabase-kong") {
      problems.push(
        `Hostname "${parsed.hostname}" only resolves inside the Docker network. ` +
          `This value is compiled into the browser bundle, so the browser cannot reach it. ` +
          `Put a public domain or tunnel in front of self-hosted Supabase.`,
      );
    }
  }
}

if (anonKey) {
  const role = jwtRole(anonKey);
  if (role === "service_role") {
    problems.push(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY holds a service_role key. It bypasses every RLS policy " +
        "and is shipped to the browser. Replace it with the anon key and rotate the leaked one.",
    );
  } else if (role) {
    process.stdout.write(`anon key role ${role}\n`);
  } else if (!anonKey.startsWith("sb_publishable_")) {
    notes.push("The anon key is not a JWT and not a publishable key — check you copied the right value.");
  }
}

if (url && anonKey && problems.length === 0) {
  const healthUrl = `${url.replace(/\/+$/, "")}/auth/v1/health`;
  process.stdout.write(`probing       ${healthUrl}\n`);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const response = await fetch(healthUrl, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (response.ok) {
      process.stdout.write(`auth health   ${response.status} ok\n`);
    } else {
      problems.push(
        `Supabase auth responded ${response.status}. Check the project is running and the anon key belongs to it.`,
      );
    }
  } catch (error) {
    const reason = error?.name === "AbortError" ? "timed out after 6s" : String(error?.message ?? error);
    problems.push(`Could not reach Supabase auth (${reason}). Is the project running?`);
  }
}

process.stdout.write("\n");

if (problems.length === 0) {
  for (const note of notes) process.stdout.write(`note   ${note}\n`);
  process.stdout.write("ok     Environment looks healthy.\n\n");
  process.exit(0);
}

for (const problem of problems) process.stdout.write(`error  ${problem}\n`);
process.stdout.write(
  "\nFix the items above, then re-run. See references/troubleshooting.md in the skill for the long form.\n\n",
);
process.exit(1);
