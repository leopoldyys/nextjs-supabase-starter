"use client";

import { useActionState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  changeUserRole,
  initialRoleState,
  type RoleState,
} from "@/app/(admin)/actions";
import { assignableRoles, ROLE_LABELS } from "@/lib/auth/roles";
import type { AppRole } from "@/types/database";

/**
 * Per-row role editor.
 *
 * Options are limited by `assignableRoles(actorRole)` so an admin never sees a
 * super-admin option they are not allowed to grant — the database enforces it
 * regardless, this just avoids offering a choice that would fail.
 *
 * Uses a native <select>. A custom listbox would need a Radix Select dependency
 * for no gain here: there are three options, and native selects are better on
 * mobile and keyboard.
 */
export function RoleSelectForm({
  userId,
  currentRole,
  actorRole,
  isSelf,
}: {
  userId: string;
  currentRole: AppRole;
  actorRole: AppRole;
  isSelf: boolean;
}) {
  const [state, formAction, pending] = useActionState<RoleState, FormData>(
    changeUserRole,
    initialRoleState,
  );

  const options = assignableRoles(actorRole);

  if (isSelf) {
    return (
      <span className="text-muted-foreground text-xs">You cannot change your own role</span>
    );
  }

  return (
    <form action={formAction} className="flex items-center gap-2">
      <input type="hidden" name="user_id" value={userId} />

      <select
        name="role"
        defaultValue={currentRole}
        aria-label="Role"
        className="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-8 rounded-md border px-2 text-xs focus-visible:ring-2 focus-visible:outline-none"
      >
        {options.map((role) => (
          <option key={role} value={role}>
            {ROLE_LABELS[role]}
          </option>
        ))}
      </select>

      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? "Saving…" : "Update"}
      </Button>

      {state.status === "error" ? (
        <span className="text-destructive flex items-center gap-1 text-xs" role="status">
          <AlertCircle className="size-3.5 shrink-0" />
          {state.message}
        </span>
      ) : null}

      {state.status === "success" ? (
        <span className="text-success flex items-center gap-1 text-xs" role="status">
          <CheckCircle2 className="size-3.5 shrink-0" />
          Saved
        </span>
      ) : null}
    </form>
  );
}
