import type { AppRole } from "@/types/database";

/**
 * Role vocabulary.
 *
 * Two distinct questions, do not conflate them:
 *   `isAtLeast(role, "admin")`  — ordering question, for UI affordances.
 *   `hasAnyRole(role, ["admin"])` — membership question, for guards.
 *
 * Guards in `guard.ts` use the explicit membership form. Hierarchy comparisons
 * are convenient but silently grant future roles whatever sits above them in
 * the table, which is how "we added a role and accidentally gave it everything"
 * happens. Use the explicit form anywhere that decision has a security
 * consequence.
 */

export const ROLE_RANK: Record<AppRole, number> = {
  user: 10,
  admin: 20,
  super_admin: 30,
};

export const ROLE_LABELS: Record<AppRole, string> = {
  user: "User",
  admin: "Admin",
  super_admin: "Super admin",
};

export const ROLE_DESCRIPTIONS: Record<AppRole, string> = {
  user: "Standard account. Sees only their own data.",
  admin: "Can view all users and change roles below super admin.",
  super_admin: "Platform operator. Can see across tenants and grant any role.",
};

/** Roles a given actor is allowed to assign to somebody else. */
export function assignableRoles(actorRole: AppRole): AppRole[] {
  if (actorRole === "super_admin") return ["user", "admin", "super_admin"];
  if (actorRole === "admin") return ["user", "admin"];
  return [];
}

export function isAtLeast(role: AppRole, minimum: AppRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minimum];
}

export function hasAnyRole(role: AppRole, allowed: readonly AppRole[]): boolean {
  return allowed.includes(role);
}

/** Type guard for values coming from the database or a form. */
export function isAppRole(value: unknown): value is AppRole {
  return value === "user" || value === "admin" || value === "super_admin";
}
