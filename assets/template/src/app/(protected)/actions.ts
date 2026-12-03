"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";

/**
 * User-scoped Server Actions.
 *
 * `requireUser()` is the first statement in every export. A Server Action is a
 * POST endpoint reachable without the layout running, so inheriting the
 * layout's check would leave it unguarded.
 */

export type ProfileState = {
  status: "idle" | "success" | "error";
  message?: string;
};

export const initialProfileState: ProfileState = { status: "idle" };

const MAX_NAME_LENGTH = 80;

export async function updateProfile(
  _previous: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const user = await requireUser();

  const raw = formData.get("full_name");
  const fullName = typeof raw === "string" ? raw.trim() : "";

  if (fullName.length > MAX_NAME_LENGTH) {
    return { status: "error", message: `Name must be ${MAX_NAME_LENGTH} characters or fewer.` };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: fullName.length > 0 ? fullName : null })
    .eq("id", user.id);

  if (error) {
    return { status: "error", message: error.message };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/settings");

  return { status: "success", message: "Profile updated." };
}
