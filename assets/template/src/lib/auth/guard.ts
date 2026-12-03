import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/types/database";

/**
 * Authorization guards — layer 2 of the four-layer contract.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * READ THIS BEFORE ADDING A SERVER ACTION
 * ─────────────────────────────────────────────────────────────────────────────
 * A Server Action is an independently addressable POST endpoint. The layout
 * guard does NOT run for it. A user who knows the action's id can invoke it
 * directly, bypassing every check you put in the page or layout.
 *
 * Therefore: EVERY `"use server"` export in an admin path must call
 * `requireRole(...)` (or `requireSuperAdmin()`) as its first statement.
 * `scripts/check-isolation.mjs` fails the build if one does not.
 *
 * Even then, RLS is the real boundary. These guards exist to give a correct
 * 404 and to keep privileged queries out of the render path — they are not a
 * substitute for policies.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export type SessionUser = {
  id: string;
  email: string | null;
  fullName: string | null;
  avatarUrl: string | null;
  role: AppRole;
  createdAt: string | null;
};

/**
 * Resolve the current user once per request.
 *
 * Wrapped in React `cache()` so a layout and the page inside it share a single
 * round trip instead of each calling `auth.getUser()` independently.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  const [profile, roleRow] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, avatar_url, created_at")
      .eq("id", data.user.id)
      .maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", data.user.id).maybeSingle(),
  ]);

  return {
    id: data.user.id,
    email: data.user.email ?? null,
    fullName: profile.data?.full_name ?? null,
    avatarUrl: profile.data?.avatar_url ?? null,
    // Fail CLOSED. A missing role row means least privilege, never admin —
    // otherwise a deleted row would silently promote the user.
    role: roleRow.data?.role ?? "user",
    createdAt: profile.data?.created_at ?? null,
  };
});

/** Requires a session. Redirects to /login when absent. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * Requires a session AND one of the given roles.
 *
 * Returns 404 — not 403 — for an authenticated user with the wrong role, so
 * that `/admin` does not confirm its own existence to a normal user. This is
 * the same reasoning as hiding a door rather than labelling it "no entry".
 */
export async function requireRole(...allowed: AppRole[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!allowed.includes(user.role)) notFound();
  return user;
}

export async function requireSuperAdmin(): Promise<SessionUser> {
  return requireRole("super_admin");
}

/** Non-throwing check, for conditionally rendering a link or a nav item. */
export async function canAccess(...allowed: AppRole[]): Promise<boolean> {
  const user = await getSessionUser();
  return user !== null && allowed.includes(user.role);
}
