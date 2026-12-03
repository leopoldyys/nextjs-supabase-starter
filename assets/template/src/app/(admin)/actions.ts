"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guard";
import { isAppRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

/**
 * Admin-only Server Actions.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * EVERY export in this file calls `requireRole(...)` as its first statement.
 *
 * This is not belt-and-braces. A Server Action compiles to a POST endpoint with
 * an id; the route layout never runs for it. A user who has seen the id in the
 * client bundle can invoke it directly, from any page, with any payload. If the
 * guard were only in the layout, `changeUserRole` would be callable by a plain
 * user.
 *
 * `scripts/check-isolation.mjs` fails the build when an exported server action in
 * an admin path does not call a guard near the top. Do not work around it.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export type RoleState = {
  status: "idle" | "success" | "error";
  message?: string;
};

export const initialRoleState: RoleState = { status: "idle" };

function humanise(message: string): string {
  const normalised = message.toLowerCase();
  if (normalised.includes("insufficient_privilege")) {
    return "Your role no longer permits this change. Reload the page.";
  }
  if (normalised.includes("last super_admin")) {
    return "This is the last super admin. Promote somebody else first.";
  }
  if (normalised.includes("your own role")) {
    return "You cannot change your own role.";
  }
  if (normalised.includes("only a super_admin")) {
    return "Only a super admin can grant the super admin role.";
  }
  return message;
}

export async function changeUserRole(
  _previous: RoleState,
  formData: FormData,
): Promise<RoleState> {
  const actor = await requireRole("admin", "super_admin");

  const targetId = formData.get("user_id");
  const role = formData.get("role");

  if (typeof targetId !== "string" || targetId.length === 0) {
    return { status: "error", message: "Missing user." };
  }
  if (!isAppRole(role)) {
    return { status: "error", message: "Unknown role." };
  }
  if (targetId === actor.id) {
    return { status: "error", message: "You cannot change your own role." };
  }
  if (role === "super_admin" && actor.role !== "super_admin") {
    return { status: "error", message: "Only a super admin can grant the super admin role." };
  }

  const supabase = await createClient();

  // The database re-checks the caller's role inside admin_set_role(), so this
  // call is safe even if the checks above were bypassed. They exist to produce
  // a useful message, not to provide the guarantee.
  const { error } = await supabase.rpc("admin_set_role", { _target: targetId, _role: role });

  if (error) {
    return { status: "error", message: humanise(error.message) };
  }

  revalidatePath("/admin/users");
  revalidatePath("/admin");

  return { status: "success", message: "Role updated." };
}
