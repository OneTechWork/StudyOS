"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Send,
} from "lucide-react";
import { requestPasswordResetAction } from "@/lib/actions/auth-recovery";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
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
      const result = await requestPasswordResetAction(email);
      if (!result.success) {
        setFeedback({
          type: "error",
          message: result.error ?? "Unable to send reset link.",
        });
      } else {
        setFeedback({
          type: "success",
          message:
            result.message ??
            "Password reset link sent. Check your inbox or spam folder.",
        });
      }
    } catch {
      setFeedback({
        type: "error",
        message: "Network error while requesting password reset.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="border-border-strong shadow-xl">
      <CardContent className="p-6 sm:p-7">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-primary">
            Reset your password
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-secondary">
            Enter your registered email address and we&apos;ll send you a
            recovery link.
          </p>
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
              htmlFor="forgot-email"
              className="block text-xs font-medium text-secondary"
            >
              Registered Email Address <span className="text-rose-400">*</span>
            </label>
            <input
              id="forgot-email"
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
                <span>Sending Recovery Link...</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                <span>Send Reset Link</span>
              </>
            )}
          </Button>
        </form>

        <div className="mt-5 border-t border-border pt-4 text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary transition-colors hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
