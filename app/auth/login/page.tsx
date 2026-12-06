"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

function getCallbackErrorMessage(code: string | null): string | null {
  if (code === "auth_callback_failed") {
    return "Email verification link expired or invalid. Please sign in or request a new link.";
  }
  if (code === "invalid_or_expired_reset_link") {
    return "Password reset link has expired or is invalid. Please request a new reset link.";
  }
  return null;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get("redirectTo");
  const callbackError = searchParams.get("error");

  const safeRedirect =
    redirectParam &&
    redirectParam.startsWith("/") &&
    !redirectParam.startsWith("//")
      ? redirectParam
      : "/dashboard";

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(() =>
    getCallbackErrorMessage(callbackError),
  );
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage("Please enter both your email and password.");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        if (error.message.toLowerCase().includes("email not confirmed")) {
          setErrorMessage(
            "Please verify your email address from your inbox before signing in.",
          );
        } else if (
          error.message.toLowerCase().includes("invalid login credentials")
        ) {
          setErrorMessage("Incorrect email or password. Please try again.");
        } else {
          setErrorMessage(error.message);
        }
        setIsSubmitting(false);
        return;
      }

      router.push(safeRedirect);
      router.refresh();
    } catch {
      setErrorMessage(
        "Unable to connect to authentication service. Check your internet connection and try again.",
      );
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="border-border-strong shadow-xl">
      <CardContent className="p-6 sm:p-7">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-primary">
            Sign in to StudyOS
          </h1>
          <p className="mt-1 text-xs text-secondary">
            Enter your student credentials to access your workspace.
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
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-medium text-secondary"
            >
              Email Address <span className="text-rose-400">*</span>
            </label>
            <input
              id="login-email"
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

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-secondary"
              >
                Password <span className="text-rose-400">*</span>
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-violet-400 transition-colors hover:text-violet-300"
              >
                Forgot password?
              </Link>
            </div>

            <div className="relative mt-1.5">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                disabled={isSubmitting}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-9 w-full rounded-lg border border-border bg-canvas pl-3 pr-9 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted transition-colors hover:text-primary cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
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
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4" />
                <span>Sign In</span>
              </>
            )}
          </Button>
        </form>

        <div className="mt-5 border-t border-border pt-4 text-center text-xs text-secondary">
          Don&apos;t have an account yet?{" "}
          <Link
            href="/register"
            className="font-medium text-violet-400 hover:text-violet-300"
          >
            Create student account
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <Card className="border-border-strong p-7 text-center text-xs text-secondary">
          Loading sign-in form...
        </Card>
      }
    >
      <LoginForm />
    </React.Suspense>
  );
}
