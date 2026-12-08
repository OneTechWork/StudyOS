"use client";

import * as React from "react";
import { Loader2, RotateCcw, Sparkles } from "lucide-react";
import type { SubjectColor } from "@/types";
import { cn } from "@/lib/utils";

export type SettingsTabId =
  | "profile"
  | "study"
  | "schedule"
  | "security"
  | "data";

export type SettingsBanner = {
  type: "success" | "error";
  message: string;
} | null;

export const MONOGRAM_GLOW_STYLES: Record<SubjectColor, string> = {
  violet:
    "border-violet-300/50 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-100 shadow-[0_0_24px_rgba(139,92,246,0.5)]",
  blue: "border-sky-300/50 bg-gradient-to-br from-sky-500/35 to-blue-600/25 text-sky-100 shadow-[0_0_24px_rgba(56,189,248,0.45)]",
  emerald:
    "border-emerald-300/50 bg-gradient-to-br from-emerald-400/30 to-teal-500/20 text-emerald-100 shadow-[0_0_24px_rgba(52,211,153,0.45)]",
  amber:
    "border-amber-300/50 bg-gradient-to-br from-amber-400/30 to-orange-500/20 text-amber-100 shadow-[0_0_24px_rgba(251,191,36,0.45)]",
  rose: "border-pink-300/50 bg-gradient-to-br from-pink-500/35 to-rose-500/20 text-pink-100 shadow-[0_0_24px_rgba(236,72,153,0.48)]",
  cyan: "border-cyan-300/50 bg-gradient-to-br from-cyan-400/30 to-teal-500/20 text-cyan-100 shadow-[0_0_24px_rgba(34,211,238,0.48)]",
};

export const DOT_GLOW_CLASSES: Record<SubjectColor, string> = {
  violet: "bg-violet-400 shadow-[0_0_8px_#a78bfa]",
  blue: "bg-sky-400 shadow-[0_0_8px_#38bdf8]",
  emerald: "bg-emerald-400 shadow-[0_0_8px_#34d399]",
  amber: "bg-amber-400 shadow-[0_0_8px_#fbbf24]",
  rose: "bg-pink-400 shadow-[0_0_8px_#f472b6]",
  cyan: "bg-cyan-400 shadow-[0_0_8px_#22d3ee]",
};

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getPasswordStrength(password: string): {
  label: string;
  score: number;
  barClass: string;
} {
  if (!password) return { label: "", score: 0, barClass: "bg-white/10" };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) {
    return {
      label: "Weak",
      score: 25,
      barClass:
        "from-rose-500 to-pink-500 shadow-[0_0_10px_rgba(244,63,94,0.7)]",
    };
  }
  if (score <= 3) {
    return {
      label: "Fair",
      score: 65,
      barClass:
        "from-amber-400 to-orange-500 shadow-[0_0_10px_rgba(251,191,36,0.7)]",
    };
  }
  return {
    label: "Strong",
    score: 100,
    barClass:
      "from-emerald-400 to-cyan-400 shadow-[0_0_12px_rgba(52,211,153,0.75)]",
  };
}

export function playTestAlarmChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    window.setTimeout(() => {
      if (ctx.state !== "closed") {
        void ctx.close().catch(() => null);
      }
    }, 1000);
    const now = ctx.currentTime;
    [880, 1046.5, 1318.5].forEach((freq, idx) => {
      const start = now + idx * 0.15;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.28);
    });
  } catch {
    // Ignore audio context restriction errors
  }
}

/* Reusable Native-Style Frosted Switch */
export interface SettingsToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
  activeText?: string;
  inactiveText?: string;
}

export function SettingsToggleSwitch({
  checked,
  onChange,
  ariaLabel,
  activeText = "On",
  inactiveText = "Off",
}: SettingsToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2.5 cursor-pointer"
    >
      <span
        className={cn(
          "text-[11px] font-semibold transition-colors",
          checked ? "text-violet-200" : "text-slate-400",
        )}
      >
        {checked ? activeText : inactiveText}
      </span>
      <span
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-all duration-200",
          checked
            ? "border-violet-300/60 bg-gradient-to-r from-violet-600 to-purple-600 shadow-[0_0_16px_rgba(139,92,246,0.55)]"
            : "border-white/15 bg-white/[0.07]",
        )}
      >
        <span
          className={cn(
            "h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200",
            checked ? "translate-x-5" : "translate-x-0",
          )}
        />
      </span>
    </button>
  );
}

/* Floating Unsaved-Changes Bar */
export interface FloatingSaveBarProps {
  isDirty: boolean;
  isSaving: boolean;
  saveLabel?: string;
  onDiscard: () => void;
  onSave?: () => void;
  formId?: string;
}

export function FloatingSaveBar({
  isDirty,
  isSaving,
  saveLabel = "Save Changes",
  onDiscard,
  onSave,
  formId,
}: FloatingSaveBarProps) {
  if (!isDirty) return null;

  return (
    <div className="studyos-settings-keep fixed inset-x-3 bottom-4 z-40 mx-auto max-w-xl animate-[fadeInUp_0.25s_ease-out] lg:bottom-6">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-violet-400/45 bg-[#0c1124]/92 px-4 py-3 shadow-[0_20px_50px_rgba(0,0,0,0.85),0_0_32px_rgba(139,92,246,0.38)] backdrop-blur-2xl">
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles className="h-4 w-4 shrink-0 text-violet-300" />
          <p className="truncate text-xs font-medium text-slate-200">
            Unsaved changes
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={onDiscard}
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.1] hover:text-white disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Discard</span>
          </button>

          <button
            type={formId ? "submit" : "button"}
            form={formId}
            disabled={isSaving}
            onClick={formId ? undefined : onSave}
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-violet-300/50 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-3.5 text-xs font-semibold text-white shadow-[0_0_20px_rgba(139,92,246,0.55)] transition-transform active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <span>{saveLabel}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
