"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import "@/components/auth/auth-curtain.css";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [isSent, setIsSent] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleResetRequest = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid registered email address.");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const supabase = createClient();
      const redirectUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/auth/callback?next=/reset-password`
          : undefined;

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        trimmedEmail,
        { redirectTo: redirectUrl },
      );

      if (resetError) {
        setError(resetError.message);
        setIsSubmitting(false);
        return;
      }

      setIsSent(true);
      setIsSubmitting(false);
    } catch {
      setError("Network error while sending reset link. Please try again.");
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {/* =================================================================
          1. MOBILE UI (< 768px): Aurora Prism Glass Card
         ================================================================= */}
      <div className="studyos-mobile-entrance relative mx-auto w-full max-w-[390px] md:hidden">
        {/* Ambient Violet Aura */}
        <div
          aria-hidden="true"
          className="studyos-mobile-aura pointer-events-none absolute -top-14 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-gradient-to-r from-violet-600/35 via-fuchsia-500/25 to-purple-500/30 blur-3xl"
        />

        {/* Floating Decorative Badges */}
        <div className="mb-4 flex items-center justify-between px-1">
          <div className="studyos-float-badge-1 inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/10 px-3 py-1 text-[11px] font-medium text-violet-200 backdrop-blur-md shadow-[0_0_20px_rgba(139,92,246,0.22)]">
            <KeyRound className="h-3 w-3 text-violet-300" />
            <span>Account Recovery</span>
          </div>

          <div className="studyos-float-badge-2 inline-flex items-center gap-1.5 rounded-full border border-purple-400/25 bg-purple-500/10 px-3 py-1 text-[11px] font-medium text-purple-200 backdrop-blur-md shadow-[0_0_20px_rgba(168,85,247,0.2)]">
            <ShieldCheck className="h-3 w-3 text-violet-300" />
            <span>Encrypted Link</span>
          </div>
        </div>

        {/* Outer Gradient Rim */}
        <div className="relative rounded-[28px] bg-gradient-to-b from-violet-400/55 via-purple-500/25 to-white/10 p-[1.5px] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85),0_0_42px_-10px_rgba(139,92,246,0.42)]">
          <div className="relative overflow-hidden rounded-[26.5px] bg-[#0a0e1d]/92 px-5 pb-6 pt-6 backdrop-blur-2xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-violet-300 to-transparent opacity-80"
            />

            <div className="studyos-panel-slide-left">
              <div className="mb-4">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                  <Sparkles className="h-3 w-3" />
                  <span>Password Recovery</span>
                </div>
                <h1 className="mt-1 bg-gradient-to-r from-white via-violet-100 to-purple-200 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
                  Forgot Password?
                </h1>
                <p className="mt-0.5 text-xs text-slate-400">
                  Enter your email to receive a password reset link
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-3.5 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              {isSent ? (
                <div className="space-y-4">
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-xs leading-relaxed text-emerald-200"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <div>
                      <p className="font-semibold text-white">
                        Reset link sent!
                      </p>
                      <p className="mt-0.5 text-emerald-200/85">
                        We sent a password recovery link to{" "}
                        <span className="font-mono text-white">{email}</span>.
                        Check your inbox or spam folder.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsSent(false);
                      setError(null);
                    }}
                    className="w-full rounded-2xl border border-white/10 bg-white/[0.04] py-2.5 text-xs font-semibold text-violet-300 transition-colors hover:bg-white/[0.08] cursor-pointer"
                  >
                    Try a different email
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleResetRequest}
                  className="space-y-4"
                  noValidate
                >
                  <div>
                    <label
                      htmlFor="m-forgot-email"
                      className="mb-1.5 block text-[11px] font-medium text-violet-200/90"
                    >
                      Registered Email Address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300/75" />
                      <input
                        id="m-forgot-email"
                        type="email"
                        autoComplete="email"
                        required
                        disabled={isSubmitting}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="student@example.com"
                        className="h-11 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 transition-all duration-200 focus:border-violet-400/70 focus:bg-violet-500/[0.08] focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 text-sm font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Sending Reset Link...</span>
                      </>
                    ) : (
                      "Send Reset Link"
                    )}
                  </button>
                </form>
              )}

              <div className="mt-5 text-center">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300 transition-colors hover:text-violet-200"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Sign In</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =================================================================
          2. DESKTOP UI (>= 768px): Diagonal Curtain Glass Card
         ================================================================= */}
      <div className="studyos-auth-shell hidden md:block">
        <main className="studyos-auth-card">
          <div className="studyos-curved-shape" aria-hidden="true" />

          <section
            className="studyos-form-box login"
            aria-label="Forgot password"
          >
            <h1 className="studyos-form-title">Reset Access</h1>
            <p className="text-xs text-slate-400">
              Enter your StudyOS email to get a recovery link
            </p>

            {error && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-[11.5px] text-rose-300"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            {isSent ? (
              <div className="mt-4 space-y-3">
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-200"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <div>
                    <p className="font-semibold text-white">Check your inbox</p>
                    <p className="mt-0.5 text-[11.5px] text-emerald-200/85">
                      Recovery link sent to{" "}
                      <span className="font-mono text-white">{email}</span>.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsSent(false);
                    setError(null);
                  }}
                  className="text-xs font-semibold text-violet-300 hover:text-violet-200 hover:underline cursor-pointer"
                >
                  Use another email address
                </button>
              </div>
            ) : (
              <form onSubmit={handleResetRequest} noValidate>
                <div className="studyos-input-box">
                  <input
                    type="email"
                    id="desktopForgotEmail"
                    name="email"
                    placeholder=" "
                    required
                    autoComplete="email"
                    disabled={isSubmitting}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <label htmlFor="desktopForgotEmail">Email Address</label>
                </div>

                <button
                  type="submit"
                  className="studyos-btn-submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Sending Link...</span>
                    </>
                  ) : (
                    "Send Reset Link"
                  )}
                </button>
              </form>
            )}

            <p className="studyos-switch-row">
              Remembered your password?
              <Link href="/login" className="studyos-switch-btn">
                Sign In
              </Link>
            </p>
          </section>

          <aside className="studyos-info-content login">
            <h2 className="studyos-accent-heading">
              Recover
              <br />
              <em>Account!</em>
            </h2>
            <p className="studyos-info-copy">
              We&apos;ll send a secure one-click link so you can set a new
              password right away.
            </p>
          </aside>
        </main>
      </div>
    </>
  );
}