"use client";

import * as React from "react";
import {
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { StudentSettingsData } from "@/lib/constants/settings";
import {
  updateStudentEmailAction,
  updateStudentPasswordAction,
} from "@/lib/actions/profile";
import { getPasswordStrength, type SettingsBanner } from "./settings-shared";

export interface SecurityCredentialsTabProps {
  profile: StudentSettingsData;
  onBanner: (banner: SettingsBanner) => void;
}

export function SecurityCredentialsTab({
  profile,
  onBanner,
}: SecurityCredentialsTabProps) {
  const [newEmail, setNewEmail] = React.useState("");
  const [isUpdatingEmail, setIsUpdatingEmail] = React.useState(false);

  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = React.useState(false);

  const passwordStrength = React.useMemo(
    () => getPasswordStrength(newPassword),
    [newPassword],
  );

  const handleEmailChange = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isUpdatingEmail) return;

    onBanner(null);
    setIsUpdatingEmail(true);
    try {
      const result = await updateStudentEmailAction(newEmail);
      if (!result.success) {
        onBanner({
          type: "error",
          message: result.error ?? "Unable to update email.",
        });
      } else {
        setNewEmail("");
        onBanner({
          type: "success",
          message:
            result.message ??
            "Verification sent. Confirm your inbox to update email.",
        });
      }
    } catch {
      onBanner({
        type: "error",
        message: "Network error while updating email.",
      });
    } finally {
      setIsUpdatingEmail(false);
    }
  };

  const handlePasswordChange = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (isUpdatingPassword) return;

    onBanner(null);
    setIsUpdatingPassword(true);
    try {
      const result = await updateStudentPasswordAction(
        newPassword,
        confirmPassword,
      );
      if (!result.success) {
        onBanner({
          type: "error",
          message: result.error ?? "Unable to update password.",
        });
      } else {
        setNewPassword("");
        setConfirmPassword("");
        onBanner({
          type: "success",
          message: result.message ?? "Password updated successfully.",
        });
      }
    } catch {
      onBanner({
        type: "error",
        message: "Network error while updating password.",
      });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Current Verified Login Identity Strip */}
      <section className="glass-card flex items-center justify-between gap-3 rounded-3xl p-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300 shadow-[0_0_18px_rgba(52,211,153,0.25)]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-400">
              Active Login Email
            </p>
            <p className="truncate text-sm font-bold text-white">
              {profile.email}
            </p>
          </div>
        </div>

        <span className="shrink-0 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
          Verified
        </span>
      </section>

      {/* Change Email Card */}
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-3 border-b border-white/[0.08] pb-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/40 bg-cyan-500/20 text-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.22)]">
            <Mail className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">
              Reset / Change Email Address
            </h3>
            <p className="text-xs text-slate-400">
              A confirmation link will be sent to verify your new email
            </p>
          </div>
        </div>

        <form onSubmit={handleEmailChange} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="sec-new-email"
              className="block text-xs font-medium text-violet-200/90"
            >
              New Email Address
            </label>
            <input
              id="sec-new-email"
              type="email"
              required
              disabled={isUpdatingEmail}
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="student.new@example.com"
              className="mt-1.5 h-11 w-full rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/65 focus:bg-violet-500/[0.07] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="flex items-center justify-end border-t border-white/[0.08] pt-4">
            <button
              type="submit"
              disabled={isUpdatingEmail}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-cyan-300/40 bg-cyan-500/15 px-5 text-xs font-semibold text-cyan-200 shadow-[0_0_18px_rgba(34,211,238,0.25)] transition-all hover:bg-cyan-500/25 disabled:opacity-50 cursor-pointer"
            >
              {isUpdatingEmail ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Sending Link...</span>
                </>
              ) : (
                "Send Verification Link"
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Change Password Card */}
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-300/40 bg-violet-500/20 text-violet-300 shadow-[0_0_16px_rgba(139,92,246,0.28)]">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                Reset / Update Password
              </h3>
              <p className="text-xs text-slate-400">
                Use at least 8 characters with letters &amp; numbers
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide passwords" : "Show passwords"}
            className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-2 text-slate-300 hover:bg-white/[0.1] hover:text-white cursor-pointer"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>

        <form onSubmit={handlePasswordChange} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="sec-new-pass"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-violet-200/90"
              >
                <Lock className="h-3.5 w-3.5 text-violet-300" />
                <span>New Password</span>
              </label>
              <input
                id="sec-new-pass"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                disabled={isUpdatingPassword}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min. 8 characters"
                className="h-11 w-full rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/65 focus:bg-violet-500/[0.07] focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="sec-confirm-pass"
                className="mb-1.5 block text-xs font-medium text-violet-200/90"
              >
                Confirm New Password
              </label>
              <input
                id="sec-confirm-pass"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                disabled={isUpdatingPassword}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className="h-11 w-full rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/65 focus:bg-violet-500/[0.07] focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          {newPassword.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Password Strength</span>
                <span className="font-semibold text-slate-200">
                  {passwordStrength.label}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08] p-0.5">
                <div
                  className={cn(
                    "h-full rounded-full bg-gradient-to-r transition-all duration-300",
                    passwordStrength.barClass,
                  )}
                  style={{ width: `${passwordStrength.score}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end border-t border-white/[0.08] pt-4">
            <button
              type="submit"
              disabled={isUpdatingPassword}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all hover:scale-[1.02] disabled:opacity-50 cursor-pointer"
            >
              {isUpdatingPassword ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Updating Password...</span>
                </>
              ) : (
                "Update Password"
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
