"use client";

import * as React from "react";
import Link from "next/link";
import {
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  KeyRound,
} from "lucide-react";
import { completePasswordResetAction } from "@/lib/actions/auth-recovery";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function ResetPasswordPage() {
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setFeedback(null);
    setIsSubmitting(true);

    try {
      const result = await completePasswordResetAction(
        newPassword,
        confirmPassword,
      );
      if (!result.success) {
        setFeedback({
          type: "error",
          message: result.error ?? "Unable to update password.",
        });
        setIsSubmitting(false);
        return;
      }

      setFeedback({
        type: "success",
        message:
          result.message ??
          "Password updated successfully! Redirecting to dashboard...",
      });
      window.setTimeout(() => {
        window.location.assign("/dashboard");
      }, 1200);
    } catch {
      setFeedback({
        type: "error",
        message: "Network error while saving new password.",
      });
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="border-border-strong shadow-xl">
      <CardContent className="p-6 sm:p-7">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-primary">
              Create new password
            </h1>
            <p className="mt-1 text-xs text-secondary">
              Set a strong password (minimum 8 characters) for your account.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide passwords" : "Show passwords"}
            className="rounded-md p-1.5 text-secondary hover:bg-surface-hover hover:text-primary cursor-pointer"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>

        {feedback && (
          <div
            role={feedback.type === "error" ? "alert" : "status"}
            className={
              feedback.type === "error"
                ? "mt-4 flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300"
                : "mt-4 flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300"
            }
          >
            {feedback.type === "error" ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            )}
            <p className="leading-relaxed">{feedback.message}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div>
            <label
              htmlFor="reset-new-password"
              className="block text-xs font-medium text-secondary"
            >
              New Password <span className="text-rose-400">*</span>
            </label>
            <input
              id="reset-new-password"
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              autoComplete="new-password"
              disabled={isSubmitting}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="mt-1.5 h-9 w-full rounded-lg border border-border bg-canvas px-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="reset-confirm-password"
              className="block text-xs font-medium text-secondary"
            >
              Confirm New Password <span className="text-rose-400">*</span>
            </label>
            <input
              id="reset-confirm-password"
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              autoComplete="new-password"
              disabled={isSubmitting}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat new password"
              className="mt-1.5 h-9 w-full rounded-lg border border-border bg-canvas px-3 text-sm text-primary placeholder:text-muted focus:border-accent focus:outline-none disabled:opacity-60"
            />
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
                <span>Updating Password...</span>
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" />
                <span>Update Password &amp; Continue</span>
              </>
            )}
          </Button>
        </form>

        <div className="mt-5 border-t border-border pt-4 text-center">
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-secondary transition-colors hover:text-primary"
          >
            Need a new reset link?
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
