"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, MailCheck } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { initialAuthState, signIn, signUp, type AuthState } from "@/app/(auth)/actions";

type Mode = "login" | "signup";

const COPY = {
  login: {
    title: "Welcome back",
    description: "Sign in to reach your dashboard.",
    submit: "Sign in",
    pending: "Signing in…",
    switchText: "Don't have an account?",
    switchLabel: "Create one",
    switchHref: "/signup",
  },
  signup: {
    title: "Create your account",
    description: "New accounts start with the user role.",
    submit: "Create account",
    pending: "Creating account…",
    switchText: "Already have an account?",
    switchLabel: "Sign in",
    switchHref: "/login",
  },
} as const;

export function AuthForm({ mode, next }: { mode: Mode; next?: string }) {
  const copy = COPY[mode];
  const action = mode === "login" ? signIn : signUp;
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    action,
    initialAuthState,
  );

  if (state.status === "check-email") {
    return (
      <div className="flex flex-col gap-4">
        <span className="bg-success/10 text-success flex size-10 items-center justify-center rounded-full">
          <MailCheck className="size-5" />
        </span>
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Confirm your email</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            We sent a confirmation link to{" "}
            <span className="text-foreground font-medium">{state.message}</span>. Open it to finish
            creating your account.
          </p>
        </div>
        <Button asChild variant="outline" className="mt-2 w-full">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{copy.title}</h1>
        <p className="text-muted-foreground mt-1.5 text-sm">{copy.description}</p>
      </div>

      {state.status === "error" && state.message ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

      <form action={formAction} className="flex flex-col gap-4">
        {next ? <input type="hidden" name="next" value={next} /> : null}

        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            aria-invalid={state.status === "error" ? true : undefined}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            placeholder={mode === "signup" ? "At least 8 characters" : "••••••••"}
            minLength={8}
            required
            aria-invalid={state.status === "error" ? true : undefined}
          />
        </div>

        <Button type="submit" className="mt-1 w-full" disabled={pending}>
          {pending ? copy.pending : copy.submit}
        </Button>
      </form>

      <p className="text-muted-foreground text-center text-sm">
        {copy.switchText}{" "}
        <Link href={copy.switchHref} className="text-primary font-medium hover:underline">
          {copy.switchLabel}
        </Link>
      </p>
    </div>
  );
}
