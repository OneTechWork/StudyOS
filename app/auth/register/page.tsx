"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function RegisterPage() {
  const router = useRouter();

  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [className, setClassName] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");

  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [confirmationEmailSent, setConfirmationEmailSent] = React.useState<
    string | null
  >(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedClass = className.trim();

    if (trimmedName.length < 2) {
      setErrorMessage("Please enter your full name (at least 2 characters).");
      return;
    }

    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    if (password.length < 8) {
      setErrorMessage("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match. Please re-enter carefully.");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const supabase = createClient();
      const emailRedirectTo = `${window.location.origin}/auth/callback?next=/dashboard`;

      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          emailRedirectTo,
          data: {
            full_name: trimmedName,
            class_name: trimmedClass || null,
          },
        },
      });

      if (error) {
        if (error.message.toLowerCase().includes("already registered")) {
          setErrorMessage(
            "An account with this email already exists. Please sign in instead.",
          );
        } else {
          setErrorMessage(error.message);
        }
        setIsSubmitting(false);
        return;
      }

      // Supabase returns empty identities array when duplicate signup occurs with email confirmation enabled
      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        setErrorMessage(
          "An account with this email already exists. Please sign in instead.",
        );
        setIsSubmitting(false);
        return;
      }

      // If email confirmation is required, session will be null until user clicks link
      if (!data.session) {
        setConfirmationEmailSent(trimmedEmail);
        setIsSubmitting(false);
        return;
      }

      // Ensure profile row is synced when session is active immediately
      if (data.user) {
        await supabase.from("profiles").upsert({
          id: data.user.id,
          full_name: trimmedName,
          class_name: trimmedClass || null,
        });
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setErrorMessage(
        "Unable to complete registration right now. Check your network connection and try again.",
      );
      setIsSubmitting(false);
    }
  };

  if (confirmationEmailSent) {
    return (
      <Card className="border-border-strong shadow-xl">
        <CardContent className="p-6 sm:p-7 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <CheckCircle2 className="h-5 w-5" />
          </div>

          <h1 className="mt-4 text-lg font-semibold tracking-tight text-primary">
            Verify your email address
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-secondary">
            We sent a confirmation link to{" "}
            <span className="font-mono font-medium text-primary">
              {confirmationEmailSent}
            </span>
            . Open the link in your inbox to activate your StudyOS account.
          </p>

          <div className="mt-6">
            <Link
              href="/login"
              className="inline-flex h-9 w-full items-center justify-center rounded-lg bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
            >
              Return to Sign In
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border-strong shadow-xl">
      <CardContent className="p-6 sm:p-7">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-primary">
            Create your StudyOS account
          </h1>
          <p className="mt-1 text-xs text-secondary">
            Set up your personal academic planner, timetable, and task tracker.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <p className="leading-relaxed">{errorMessage}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="reg-fullname"
                className="block text-xs font-medium text-secondary"
              >
                Full Name <span className="text-rose-400">*</span>
              </label>
              <input
                id="reg-fullname"
                type="text"
                autoComplete="name"
                required
                disabled={isSubmitting}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="mt-1.5 h-9 w-full rounded-lg border border-border bg-canvas px-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="reg-class"
                className="block text-xs font-medium text-secondary"
              >
                Class <span className="text-muted">(Optional)</span>
              </label>
              <input
                id="reg-class"
                type="text"
                disabled={isSubmitting}
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="e.g. Grade 12"
                className="mt-1.5 h-9 w-full rounded-lg border border-border bg-canvas px-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="reg-email"
              className="block text-xs font-medium text-secondary"
            >
              Email Address <span className="text-rose-400">*</span>
            </label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              required
              disabled={isSubmitting}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@example.com"
              className="mt-1.5 h-9 w-full rounded-lg border border-border bg-canvas px-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="reg-password"
                className="block text-xs font-medium text-secondary"
              >
                Password <span className="text-rose-400">*</span>
              </label>
              <input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                required
                disabled={isSubmitting}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 characters"
                className="mt-1.5 h-9 w-full rounded-lg border border-border bg-canvas px-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="reg-confirm-password"
                className="block text-xs font-medium text-secondary"
              >
                Confirm Password <span className="text-rose-400">*</span>
              </label>
              <input
                id="reg-confirm-password"
                type="password"
                autoComplete="new-password"
                required
                disabled={isSubmitting}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="mt-1.5 h-9 w-full rounded-lg border border-border bg-canvas px-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={isSubmitting}
            className="w-full"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Creating account...</span>
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" />
                <span>Create Account</span>
              </>
            )}
          </Button>
        </form>

        <div className="mt-5 border-t border-border pt-4 text-center text-xs text-secondary">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-violet-400 hover:text-violet-300"
          >
            Sign in
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
