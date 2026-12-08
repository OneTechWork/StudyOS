"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  BellRing,
  Coffee,
  Loader2,
  Minus,
  Plus,
  ShieldAlert,
  Target,
  Timer,
  Volume2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  BREAK_DURATION_OPTIONS,
  FOCUS_DURATION_OPTIONS,
  type StudentSettingsData,
} from "@/lib/constants/settings";
import { updateStudyPreferencesAction } from "@/lib/actions/profile";
import {
  FloatingSaveBar,
  SettingsToggleSwitch,
  playTestAlarmChime,
  type SettingsBanner,
} from "./settings-shared";

export interface StudyFocusTabProps {
  profile: StudentSettingsData;
  onBanner: (banner: SettingsBanner) => void;
}

export function StudyFocusTab({ profile, onBanner }: StudyFocusTabProps) {
  const router = useRouter();

  const [dailyGoalHours, setDailyGoalHours] = React.useState<number>(
    profile.dailyGoalHours,
  );
  const [defaultFocusMinutes, setDefaultFocusMinutes] = React.useState<number>(
    profile.defaultFocusMinutes,
  );
  const [defaultBreakMinutes, setDefaultBreakMinutes] = React.useState<number>(
    profile.defaultBreakMinutes,
  );
  const [strictLockdownDefault, setStrictLockdownDefault] =
    React.useState<boolean>(profile.strictLockdownDefault);
  const [alarmSoundEnabled, setAlarmSoundEnabled] = React.useState<boolean>(
    profile.alarmSoundEnabled,
  );
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    setDailyGoalHours(profile.dailyGoalHours);
    setDefaultFocusMinutes(profile.defaultFocusMinutes);
    setDefaultBreakMinutes(profile.defaultBreakMinutes);
    setStrictLockdownDefault(profile.strictLockdownDefault);
    setAlarmSoundEnabled(profile.alarmSoundEnabled);
  }, [
    profile.dailyGoalHours,
    profile.defaultFocusMinutes,
    profile.defaultBreakMinutes,
    profile.strictLockdownDefault,
    profile.alarmSoundEnabled,
  ]);

  const isDirty =
    dailyGoalHours !== profile.dailyGoalHours ||
    defaultFocusMinutes !== profile.defaultFocusMinutes ||
    defaultBreakMinutes !== profile.defaultBreakMinutes ||
    strictLockdownDefault !== profile.strictLockdownDefault ||
    alarmSoundEnabled !== profile.alarmSoundEnabled;

  const handleDiscard = () => {
    setDailyGoalHours(profile.dailyGoalHours);
    setDefaultFocusMinutes(profile.defaultFocusMinutes);
    setDefaultBreakMinutes(profile.defaultBreakMinutes);
    setStrictLockdownDefault(profile.strictLockdownDefault);
    setAlarmSoundEnabled(profile.alarmSoundEnabled);
    onBanner(null);
  };

  const handleSaveStudyPrefs = async () => {
    if (isSaving) return;

    onBanner(null);
    setIsSaving(true);
    try {
      const result = await updateStudyPreferencesAction({
        dailyGoalHours,
        defaultFocusMinutes,
        defaultBreakMinutes,
        strictLockdownDefault,
        alarmSoundEnabled,
      });

      if (!result.success) {
        onBanner({
          type: "error",
          message: result.error ?? "Unable to save preferences.",
        });
      } else {
        onBanner({
          type: "success",
          message: result.message ?? "Study & focus preferences updated.",
        });
        router.refresh();
      }
    } catch {
      onBanner({
        type: "error",
        message: "Network error while saving preferences.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Group 1: Daily Goal & Timer Blocks */}
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="border-b border-white/[0.08] pb-4">
          <h3 className="text-sm font-bold tracking-tight text-white">
            Focus Timer &amp; Daily Target
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Configure your analytics goal benchmark and default Pomodoro
            durations
          </p>
        </div>

        <div className="divide-y divide-white/[0.08]">
          {/* Daily Study Goal Stepper */}
          <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-400/35 bg-violet-500/15 text-violet-300 shadow-[0_0_16px_rgba(139,92,246,0.25)]">
                <Target className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-white">
                  Daily Self-Study Goal
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Target line displayed on Progress Analytics charts
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={() =>
                  setDailyGoalHours((prev) =>
                    Math.max(0.5, Math.round((prev - 0.5) * 10) / 10),
                  )
                }
                aria-label="Decrease daily goal"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.05] text-slate-300 transition-all hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>

              <span className="w-16 text-center font-mono text-sm font-bold text-white tabular-nums">
                {dailyGoalHours.toFixed(1)}h
              </span>

              <button
                type="button"
                onClick={() =>
                  setDailyGoalHours((prev) =>
                    Math.min(16, Math.round((prev + 0.5) * 10) / 10),
                  )
                }
                aria-label="Increase daily goal"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.05] text-slate-300 transition-all hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Default Focus Block */}
          <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-400/35 bg-cyan-500/15 text-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.22)]">
                <Timer className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-white">
                  Default Focus Block
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Pre-selected timer length when opening Focus Mode
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-auto">
              {FOCUS_DURATION_OPTIONS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDefaultFocusMinutes(mins)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 font-mono text-xs font-semibold transition-all cursor-pointer",
                    defaultFocusMinutes === mins
                      ? "border-violet-400/55 bg-gradient-to-r from-violet-600/85 to-purple-600/75 text-white shadow-[0_0_16px_rgba(139,92,246,0.45)]"
                      : "border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-violet-400/35 hover:text-white",
                  )}
                >
                  {mins}m
                </button>
              ))}
            </div>
          </div>

          {/* Short Break Duration */}
          <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.22)]">
                <Coffee className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-white">
                  Short Break Interval
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Recovery rest duration between deep focus sessions
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 self-end sm:self-auto">
              {BREAK_DURATION_OPTIONS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDefaultBreakMinutes(mins)}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 font-mono text-xs font-semibold transition-all cursor-pointer",
                    defaultBreakMinutes === mins
                      ? "border-violet-400/55 bg-gradient-to-r from-violet-600/85 to-purple-600/75 text-white shadow-[0_0_16px_rgba(139,92,246,0.45)]"
                      : "border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-violet-400/35 hover:text-white",
                  )}
                >
                  {mins}m
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Group 2: Lockdown & Audio Controls */}
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="border-b border-white/[0.08] pb-4">
          <h3 className="text-sm font-bold tracking-tight text-white">
            Distraction Shield &amp; Alarm
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Control strict fullscreen lockdown and completion sound behavior
          </p>
        </div>

        <div className="divide-y divide-white/[0.08]">
          {/* Strict Lockdown Switch */}
          <div className="flex items-center justify-between gap-4 py-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15 text-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.22)]">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-white">
                  Strict Lockdown by Default
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Auto-activate fullscreen lock &amp; tab-switch strike tracking
                </p>
              </div>
            </div>

            <SettingsToggleSwitch
              checked={strictLockdownDefault}
              onChange={setStrictLockdownDefault}
              ariaLabel="Toggle strict lockdown by default"
              activeText="On"
              inactiveText="Off"
            />
          </div>

          {/* Continuous Completion Alarm */}
          <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-purple-400/35 bg-purple-500/15 text-purple-300 shadow-[0_0_16px_rgba(168,85,247,0.25)]">
                <BellRing className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-white">
                  Continuous Completion Alarm
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Ring and vibrate continuously until stopped at 00:00
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 self-end sm:self-auto">
              <button
                type="button"
                onClick={playTestAlarmChime}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-slate-200 transition-all hover:border-violet-400/45 hover:bg-violet-500/15 hover:text-white cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5 text-violet-300" />
                <span>Test</span>
              </button>

              <SettingsToggleSwitch
                checked={alarmSoundEnabled}
                onChange={setAlarmSoundEnabled}
                ariaLabel="Toggle completion alarm sound"
                activeText="On"
                inactiveText="Muted"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end border-t border-white/[0.08] pt-4">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSaveStudyPrefs}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all hover:scale-[1.02] disabled:opacity-60 cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              "Save Study Preferences"
            )}
          </button>
        </div>
      </section>

      <FloatingSaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        saveLabel="Save Preferences"
        onDiscard={handleDiscard}
        onSave={handleSaveStudyPrefs}
      />
    </div>
  );
}
