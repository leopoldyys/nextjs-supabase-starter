"use client";

import { useActionState } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  initialProfileState,
  updateProfile,
  type ProfileState,
} from "@/app/(protected)/actions";

export function ProfileForm({ fullName }: { fullName: string | null }) {
  const [state, formAction, pending] = useActionState<ProfileState, FormData>(
    updateProfile,
    initialProfileState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="full_name">Display name</Label>
        <Input
          id="full_name"
          name="full_name"
          defaultValue={fullName ?? ""}
          placeholder="Your name"
          maxLength={80}
          autoComplete="name"
        />
        <p className="text-muted-foreground text-xs">
          Shown in the sidebar and in the admin user list. Leave blank to fall back to your email.
        </p>
      </div>

      {state.status === "success" ? (
        <Alert variant="success">
          <CheckCircle2 />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

      {state.status === "error" ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
