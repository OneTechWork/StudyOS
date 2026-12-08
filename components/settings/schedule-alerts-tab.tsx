"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BellRing, CalendarClock, Clock, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  EXAM_ALERT_DAY_OPTIONS,
  PERIOD_DURATION_OPTIONS,
  type StudentSettingsData,
} from "@/lib/constants/settings";
import { updateScheduleAlertsAction } from "@/lib/actions/profile";
import { FloatingSaveBar, type SettingsBanner } from "./settings-shared";

export interface ScheduleAlertsTabProps {
  profile: StudentSettingsData;
  onBanner: (banner: SettingsBanner) => void;
}

export function ScheduleAlertsTab({
  profile,
  onBanner,
}: ScheduleAlertsTabProps) {
  const router = useRouter();

  const [examAlertDays, setExamAlertDays] = React.useState<number>(
    profile.examAlertDays,
  );
  const [defaultPeriodMinutes, setDefaultPeriodMinutes] =
    React.useState<number>(profile.defaultPeriodMinutes);
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    setExamAlertDays(profile.examAlertDays);
    setDefaultPeriodMinutes(profile.defaultPeriodMinutes);
  }, [profile.examAlertDays, profile.defaultPeriodMinutes]);

  const isDirty =
    examAlertDays !== profile.examAlertDays ||
    defaultPeriodMinutes !== profile.defaultPeriodMinutes;

  const handleDiscard = () => {
    setExamAlertDays(profile.examAlertDays);
    setDefaultPeriodMinutes(profile.defaultPeriodMinutes);
    onBanner(null);
  };

  const handleSaveScheduleAlerts = async () => {
    if (isSaving) return;

    onBanner(null);
    setIsSaving(true);
    try {
      const result = await updateScheduleAlertsAction({
        examAlertDays,
        defaultPeriodMinutes,
      });

      if (!result.success) {
        onBanner({
          type: "error",
          message: result.error ?? "Unable to save schedule settings.",
        });
      } else {
        onBanner({
          type: "success",
          message: result.message ?? "Schedule & exam alert settings saved.",
        });
        router.refresh();
      }
    } catch {
      onBanner({
        type: "error",
        message: "Network error while saving settings.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="border-b border-white/[0.08] pb-4">
          <h3 className="text-sm font-bold tracking-tight text-white">
            Timetable &amp; Exam Alert Thresholds
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Customize default class slot lengths and urgent exam countdown
            warnings
          </p>
        </div>

        <div className="divide-y divide-white/[0.08]">
          {/* Exam Urgency Highlight Window */}
          <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15 text-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.22)]">
                <BellRing className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-white">
                  Exam Urgency Highlight Window
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Highlight upcoming exam cards in amber/rose within this
                  countdown window
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-auto">
              {EXAM_ALERT_DAY_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setExamAlertDays(option.value)}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                    examAlertDays === option.value
                      ? "border-violet-400/55 bg-gradient-to-r from-violet-600/85 to-purple-600/75 text-white shadow-[0_0_16px_rgba(139,92,246,0.45)]"
                      : "border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-violet-400/35 hover:text-white",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {/* Default Class Period Duration */}
          <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-400/35 bg-cyan-500/15 text-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.22)]">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-white">
                  Default Class Period Duration
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Default duration suggested when scheduling new timetable
                  classes
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-auto">
              {PERIOD_DURATION_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setDefaultPeriodMinutes(option.value)}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 font-mono text-xs font-semibold transition-all cursor-pointer",
                    defaultPeriodMinutes === option.value
                      ? "border-violet-400/55 bg-gradient-to-r from-violet-600/85 to-purple-600/75 text-white shadow-[0_0_16px_rgba(139,92,246,0.45)]"
                      : "border-white/[0.08] bg-white/[0.04] text-slate-300 hover:border-violet-400/35 hover:text-white",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Summary Strip */}
        <div className="mt-2 flex items-center gap-2.5 rounded-2xl border border-violet-400/20 bg-violet-500/[0.06] px-3.5 py-2.5 text-xs text-violet-200/90">
          <CalendarClock className="h-4 w-4 shrink-0 text-violet-300" />
          <span>
            Active threshold: exams within{" "}
            <strong className="text-white">{examAlertDays} days</strong> turn
            urgent, and new periods default to{" "}
            <strong className="font-mono text-white">
              {defaultPeriodMinutes} mins
            </strong>
            .
          </span>
        </div>

        <div className="mt-5 flex items-center justify-end border-t border-white/[0.08] pt-4">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSaveScheduleAlerts}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all hover:scale-[1.02] disabled:opacity-60 cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Saving Settings...</span>
              </>
            ) : (
              "Save Schedule Settings"
            )}
          </button>
        </div>
      </section>

      <FloatingSaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        saveLabel="Save Settings"
        onDiscard={handleDiscard}
        onSave={handleSaveScheduleAlerts}
      />
    </div>
  );
}
