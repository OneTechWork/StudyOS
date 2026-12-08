"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import "@/components/auth/auth-curtain.css";

export default function ResetPasswordPage() {
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showMobilePassword, setShowMobilePassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isSuccess, setIsSuccess] = React.useState(false);
  const [isUpdating, setIsUpdating] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    const supabase = createClient();
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (!data.session) {
        setError(
          "No active password reset session found. Please open the reset link from your email or request a new one.",
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleUpdatePassword = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (isUpdating) return;

    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match. Please re-enter carefully.");
      return;
    }

    setError(null);
    setIsUpdating(true);

    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        setError(
          updateError.message ||
            "Reset session expired. Please request a fresh reset link.",
        );
        setIsUpdating(false);
        return;
      }

      setIsSuccess(true);
      setIsUpdating(false);

      setTimeout(() => {
        window.location.assign("/dashboard");
      }, 1500);
    } catch {
      setError("Network error while updating password. Please try again.");
      setIsUpdating(false);
    }
  };

  return (
    <>
      {/* =================================================================
          1. MOBILE UI (< 768px): Aurora Prism Glass Card
         ================================================================= */}
      <div className="studyos-mobile-entrance relative mx-auto w-full max-w-[390px] md:hidden">
        <div
          aria-hidden="true"
          className="studyos-mobile-aura pointer-events-none absolute -top-14 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-gradient-to-r from-violet-600/35 via-fuchsia-500/25 to-purple-500/30 blur-3xl"
        />

        {/* Floating Decorative Badges */}
        <div className="mb-4 flex items-center justify-between px-1">
          <div className="studyos-float-badge-1 inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/10 px-3 py-1 text-[11px] font-medium text-violet-200 backdrop-blur-md shadow-[0_0_20px_rgba(139,92,246,0.22)]">
            <KeyRound className="h-3 w-3 text-violet-300" />
            <span>New Credentials</span>
          </div>

          <div className="studyos-float-badge-2 inline-flex items-center gap-1.5 rounded-full border border-purple-400/25 bg-purple-500/10 px-3 py-1 text-[11px] font-medium text-purple-200 backdrop-blur-md shadow-[0_0_20px_rgba(168,85,247,0.2)]">
            <ShieldCheck className="h-3 w-3 text-violet-300" />
            <span>256-Bit Auth</span>
          </div>
        </div>

        {/* Outer Gradient Rim */}
        <div className="relative rounded-[28px] bg-gradient-to-b from-violet-400/55 via-purple-500/25 to-white/10 p-[1.5px] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85),0_0_42px_-10px_rgba(139,92,246,0.42)]">
          <div className="relative overflow-hidden rounded-[26.5px] bg-[#0a0e1d]/92 px-5 pb-6 pt-6 backdrop-blur-2xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-violet-300 to-transparent opacity-80"
            />

            <div className="studyos-panel-slide-right">
              <div className="mb-4">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                  <Sparkles className="h-3 w-3" />
                  <span>Security Update</span>
                </div>
                <h1 className="mt-1 bg-gradient-to-r from-white via-violet-100 to-purple-200 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
                  Set New Password
                </h1>
                <p className="mt-0.5 text-xs text-slate-400">
                  Choose a strong password for your StudyOS account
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

              {isSuccess ? (
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-xs leading-relaxed text-emerald-200"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <div>
                    <p className="font-semibold text-white">
                      Password updated!
                    </p>
                    <p className="mt-0.5 text-emerald-200/85">
                      Redirecting you to your StudyOS workspace...
                    </p>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleUpdatePassword}
                  className="space-y-3.5"
                  noValidate
                >
                  <div>
                    <label
                      htmlFor="m-new-password"
                      className="mb-1.5 block text-[11px] font-medium text-violet-200/90"
                    >
                      New Password (Min. 8 chars)
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300/75" />
                      <input
                        id="m-new-password"
                        type={showMobilePassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        disabled={isUpdating}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="h-11 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-10 pr-10 text-sm text-white placeholder:text-slate-500 transition-all duration-200 focus:border-violet-400/70 focus:bg-violet-500/[0.08] focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowMobilePassword((v) => !v)}
                        aria-label={
                          showMobilePassword ? "Hide password" : "Show password"
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showMobilePassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="m-confirm-password"
                      className="mb-1.5 block text-[11px] font-medium text-violet-200/90"
                    >
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300/75" />
                      <input
                        id="m-confirm-password"
                        type={showMobilePassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        disabled={isUpdating}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="h-11 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 transition-all duration-200 focus:border-violet-400/70 focus:bg-violet-500/[0.08] focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isUpdating}
                    className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 text-sm font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                  >
                    {isUpdating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Updating Password...</span>
                      </>
                    ) : (
                      "Update Password"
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
            aria-label="Reset password"
          >
            <h1 className="studyos-form-title">New Password</h1>
            <p className="text-xs text-slate-400">
              Create a new password for your StudyOS account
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

            {isSuccess ? (
              <div
                role="status"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-200"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <div>
                  <p className="font-semibold text-white">Password updated!</p>
                  <p className="mt-0.5 text-[11.5px] text-emerald-200/85">
                    Taking you back to your dashboard...
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleUpdatePassword} noValidate>
                <div className="studyos-input-box">
                  <input
                    type="password"
                    id="desktopNewPassword"
                    name="newPassword"
                    placeholder=" "
                    required
                    autoComplete="new-password"
                    disabled={isUpdating}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <label htmlFor="desktopNewPassword">
                    New Password (Min. 8 chars)
                  </label>
                </div>

                <div className="studyos-input-box">
                  <input
                    type="password"
                    id="desktopConfirmPassword"
                    name="confirmPassword"
                    placeholder=" "
                    required
                    autoComplete="new-password"
                    disabled={isUpdating}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                  <label htmlFor="desktopConfirmPassword">
                    Confirm Password
                  </label>
                </div>

                <button
                  type="submit"
                  className="studyos-btn-submit"
                  disabled={isUpdating}
                >
                  {isUpdating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Updating...</span>
                    </>
                  ) : (
                    "Update Password"
                  )}
                </button>
              </form>
            )}

            <p className="studyos-switch-row">
              Back to login?
              <Link href="/login" className="studyos-switch-btn">
                Sign In
              </Link>
            </p>
          </section>

          <aside className="studyos-info-content login">
            <h2 className="studyos-accent-heading">
              Fresh
              <br />
              <em>Start!</em>
            </h2>
            <p className="studyos-info-copy">
              Set a strong password and jump right back into your classes and
              tasks.
            </p>
          </aside>
        </main>
      </div>
    </>
  );
}
