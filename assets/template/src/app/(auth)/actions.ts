"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/site";

/**
 * Auth actions.
 *
 * Deliberately server-side rather than calling `signInWithPassword` from a
 * browser component: @supabase/ssr needs to write httpOnly-safe session cookies,
 * a Server Action is allowed to set them, and the redirect then happens before
 * the client ever renders an authenticated shell.
 */

export type AuthState = {
  status: "idle" | "error" | "check-email";
  message?: string;
};

export const initialAuthState: AuthState = { status: "idle" };

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine((value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), {
    message: "Enter a valid email address.",
  });

const credentialsSchema = z.object({
  email: emailSchema,
  password: z.string().min(8, { message: "Password must be at least 8 characters." }),
});

/**
 * Only allow same-origin, relative redirects.
 *
 * Without this, `?next=https://evil.example` turns the login form into an open
 * redirect — a phishing primitive, because the link genuinely starts on your
 * domain and the user has just authenticated.
 */
function safeNext(value: FormDataEntryValue | null): string {
  const raw = typeof value === "string" ? value : "";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return "/dashboard";
  return raw;
}

function friendly(message: string): string {
  const normalised = message.toLowerCase();
  if (normalised.includes("invalid login credentials")) {
    return "That email and password do not match an account.";
  }
  if (normalised.includes("email not confirmed")) {
    return "Confirm your email address first — check your inbox for the link.";
  }
  if (normalised.includes("already registered") || normalised.includes("already exists")) {
    return "An account with that email already exists. Try signing in instead.";
  }
  if (normalised.includes("password should be at least")) {
    return "Password must be at least 8 characters.";
  }
  if (normalised.includes("rate limit") || normalised.includes("too many")) {
    return "Too many attempts. Wait a minute and try again.";
  }
  return message;
}

export async function signIn(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Check your details." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return { status: "error", message: friendly(error.message) };
  }

  redirect(safeNext(formData.get("next")));
}

export async function signUp(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Check your details." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${SITE_URL}/auth/callback`,
    },
  });

  if (error) {
    return { status: "error", message: friendly(error.message) };
  }

  // A session is returned immediately when email confirmation is disabled
  // (the local default). In production it usually is not, so tell the user to
  // go and confirm rather than dumping them on a dashboard they cannot load.
  if (data.session) {
    redirect("/dashboard");
  }

  return {
    status: "check-email",
    message: parsed.data.email,
  };
}
