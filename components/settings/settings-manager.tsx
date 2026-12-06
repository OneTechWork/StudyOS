"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  User,
  Timer,
  CalendarClock,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Loader2,
  Volume2,
  Download,
  Trash2,
  LogOut,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Minus,
  Plus,
} from "lucide-react";
import type { SubjectColor } from "@/types";
import { cn } from "@/lib/utils";
import {
  AVATAR_ACCENT_OPTIONS,
  FOCUS_DURATION_OPTIONS,
  BREAK_DURATION_OPTIONS,
  EXAM_ALERT_DAY_OPTIONS,
  PERIOD_DURATION_OPTIONS,
  type StudentSettingsData,
} from "@/lib/constants/settings";
import {
  updateProfileIdentityAction,
  updateStudyPreferencesAction,
  updateScheduleAlertsAction,
  updateStudentEmailAction,
  updateStudentPasswordAction,
  exportStudyBackupAction,
  clearCompletedTasksAction,
  resetFocusLogsAction,
  deleteAccountPermanentlyAction,
} from "@/lib/actions/profile";
import { createClient } from "@/lib/supabase/client";
import { Modal } from "@/components/ui/modal";

export interface SettingsManagerProps {
  profile: StudentSettingsData;
}

type SettingsTabId = "profile" | "study" | "schedule" | "account";

const MONOGRAM_GLOW_STYLES: Record<SubjectColor, string> = {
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

const DOT_GLOW_CLASSES: Record<SubjectColor, string> = {
  violet: "bg-violet-400 shadow-[0_0_8px_#a78bfa]",
  blue: "bg-sky-400 shadow-[0_0_8px_#38bdf8]",
  emerald: "bg-emerald-400 shadow-[0_0_8px_#34d399]",
  amber: "bg-amber-400 shadow-[0_0_8px_#fbbf24]",
  rose: "bg-pink-400 shadow-[0_0_8px_#f472b6]",
  cyan: "bg-cyan-400 shadow-[0_0_8px_#22d3ee]",
};

const SETTINGS_TABS: ReadonlyArray<{
  id: SettingsTabId;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "profile",
    label: "Profile & Academic",
    description: "Identity, class & monogram",
    icon: User,
  },
  {
    id: "study",
    label: "Study & Focus",
    description: "Goals, timer & alarm",
    icon: Timer,
  },
  {
    id: "schedule",
    label: "Schedule & Alerts",
    description: "Exam thresholds & slots",
    icon: CalendarClock,
  },
  {
    id: "account",
    label: "Account & Data",
    description: "Security, backup & delete",
    icon: ShieldCheck,
  },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getPasswordStrength(password: string): {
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

function playTestAlarmChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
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
    // Ignore audio context errors
  }
}

export function SettingsManager({ profile }: SettingsManagerProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<SettingsTabId>("profile");

  // Tab 1: Profile & Academic Identity State
  const [fullName, setFullName] = React.useState(profile.fullName);
  const [className, setClassName] = React.useState(profile.className);
  const [schoolName, setSchoolName] = React.useState(profile.schoolName);
  const [streamOrBoard, setStreamOrBoard] = React.useState(
    profile.streamOrBoard,
  );
  const [academicYear, setAcademicYear] = React.useState(profile.academicYear);
  const [bio, setBio] = React.useState(profile.bio);
  const [avatarColor, setAvatarColor] = React.useState<SubjectColor>(
    profile.avatarColor,
  );
  const [isSavingProfile, setIsSavingProfile] = React.useState(false);

  // Tab 2: Study & Focus Preferences State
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
  const [isSavingStudy, setIsSavingStudy] = React.useState(false);

  // Tab 3: Schedule & Alerts State
  const [examAlertDays, setExamAlertDays] = React.useState<number>(
    profile.examAlertDays,
  );
  const [defaultPeriodMinutes, setDefaultPeriodMinutes] =
    React.useState<number>(profile.defaultPeriodMinutes);
  const [isSavingSchedule, setIsSavingSchedule] = React.useState(false);

  // Tab 4: Account, Security & Data State
  const [newEmail, setNewEmail] = React.useState("");
  const [isUpdatingEmail, setIsUpdatingEmail] = React.useState(false);

  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = React.useState(false);

  const [isExporting, setIsExporting] = React.useState(false);
  const [isSigningOut, setIsSigningOut] = React.useState(false);

  const [dangerAction, setDangerAction] = React.useState<
    "clear_tasks" | "reset_sessions" | null
  >(null);
  const [isExecutingDanger, setIsExecutingDanger] = React.useState(false);

  // Permanent Account Deletion State
  const [deleteModalOpen, setDeleteModalOpen] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("");
  const [isDeletingAccount, setIsDeletingAccount] = React.useState(false);

  const [banner, setBanner] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const passwordStrength = React.useMemo(
    () => getPasswordStrength(newPassword),
    [newPassword],
  );

  const memberSince = React.useMemo(() => {
    const parsed = new Date(profile.createdAt);
    if (Number.isNaN(parsed.getTime())) return "2026";
    return parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }, [profile.createdAt]);

  // Tab 1 Save Handler
  const handleSaveIdentity = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (isSavingProfile) return;

    setBanner(null);
    setIsSavingProfile(true);
    try {
      const result = await updateProfileIdentityAction({
        fullName,
        className,
        schoolName,
        streamOrBoard,
        academicYear,
        bio,
        avatarColor,
      });

      if (!result.success) {
        setBanner({
          type: "error",
          message: result.error ?? "Unable to save profile.",
        });
      } else {
        setBanner({
          type: "success",
          message: result.message ?? "Profile & academic identity saved.",
        });
        router.refresh();
      }
    } catch {
      setBanner({
        type: "error",
        message: "Network error while saving profile.",
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Tab 2 Save Handler
  const handleSaveStudyPrefs = async () => {
    if (isSavingStudy) return;

    setBanner(null);
    setIsSavingStudy(true);
    try {
      const result = await updateStudyPreferencesAction({
        dailyGoalHours,
        defaultFocusMinutes,
        defaultBreakMinutes,
        strictLockdownDefault,
        alarmSoundEnabled,
      });

      if (!result.success) {
        setBanner({
          type: "error",
          message: result.error ?? "Unable to save preferences.",
        });
      } else {
        setBanner({
          type: "success",
          message: result.message ?? "Study & focus preferences updated.",
        });
        router.refresh();
      }
    } catch {
      setBanner({
        type: "error",
        message: "Network error while saving preferences.",
      });
    } finally {
      setIsSavingStudy(false);
    }
  };

  // Tab 3 Save Handler
  const handleSaveScheduleAlerts = async () => {
    if (isSavingSchedule) return;

    setBanner(null);
    setIsSavingSchedule(true);
    try {
      const result = await updateScheduleAlertsAction({
        examAlertDays,
        defaultPeriodMinutes,
      });

      if (!result.success) {
        setBanner({
          type: "error",
          message: result.error ?? "Unable to save schedule settings.",
        });
      } else {
        setBanner({
          type: "success",
          message: result.message ?? "Schedule & exam alert settings saved.",
        });
        router.refresh();
      }
    } catch {
      setBanner({
        type: "error",
        message: "Network error while saving settings.",
      });
    } finally {
      setIsSavingSchedule(false);
    }
  };

  // Tab 4 Handlers
  const handleEmailChange = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isUpdatingEmail) return;

    setBanner(null);
    setIsUpdatingEmail(true);
    try {
      const result = await updateStudentEmailAction(newEmail);
      if (!result.success) {
        setBanner({
          type: "error",
          message: result.error ?? "Unable to update email.",
        });
      } else {
        setNewEmail("");
        setBanner({
          type: "success",
          message:
            result.message ??
            "Verification sent. Confirm your inbox to update email.",
        });
      }
    } catch {
      setBanner({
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

    setBanner(null);
    setIsUpdatingPassword(true);
    try {
      const result = await updateStudentPasswordAction(
        newPassword,
        confirmPassword,
      );
      if (!result.success) {
        setBanner({
          type: "error",
          message: result.error ?? "Unable to update password.",
        });
      } else {
        setNewPassword("");
        setConfirmPassword("");
        setBanner({
          type: "success",
          message: result.message ?? "Password updated.",
        });
      }
    } catch {
      setBanner({
        type: "error",
        message: "Network error while updating password.",
      });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleExportBackup = async () => {
    if (isExporting) return;

    setBanner(null);
    setIsExporting(true);
    try {
      const result = await exportStudyBackupAction();
      if (!result.success || !result.backupJson || !result.filename) {
        setBanner({
          type: "error",
          message: result.error ?? "Unable to generate backup.",
        });
        return;
      }

      const blob = new Blob([result.backupJson], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = result.filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);

      setBanner({
        type: "success",
        message: `Downloaded ${result.filename}`,
      });
    } catch {
      setBanner({
        type: "error",
        message: "Failed to download workspace backup.",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleConfirmDangerAction = async () => {
    if (!dangerAction || isExecutingDanger) return;

    setIsExecutingDanger(true);
    setBanner(null);
    try {
      const result =
        dangerAction === "clear_tasks"
          ? await clearCompletedTasksAction()
          : await resetFocusLogsAction();

      if (!result.success) {
        setBanner({
          type: "error",
          message: result.error ?? "Action failed.",
        });
      } else {
        setBanner({
          type: "success",
          message: result.message ?? "Workspace updated.",
        });
        router.refresh();
      }
    } catch {
      setBanner({
        type: "error",
        message: "Network error while executing action.",
      });
    } finally {
      setIsExecutingDanger(false);
      setDangerAction(null);
    }
  };

  const handlePermanentAccountDelete = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (isDeletingAccount || deleteConfirmText.trim() !== "DELETE") return;

    setIsDeletingAccount(true);
    setBanner(null);

    try {
      const result = await deleteAccountPermanentlyAction(deleteConfirmText);
      if (!result.success) {
        setBanner({
          type: "error",
          message: result.error ?? "Unable to delete account.",
        });
        setDeleteModalOpen(false);
        setIsDeletingAccount(false);
        return;
      }

      const supabase = createClient();
      await supabase.auth.signOut();
      window.location.assign("/login");
    } catch {
      setBanner({
        type: "error",
        message: "Network error while deleting account.",
      });
      setDeleteModalOpen(false);
      setIsDeletingAccount(false);
    }
  };

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      window.location.assign("/login");
    } catch {
      setIsSigningOut(false);
    }
  };
  return (
    <div className="relative space-y-6">
      {/* Ambient Glowing Light Orbs Behind Glass Cards */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute left-[8%] top-4 h-56 w-56 rounded-full bg-violet-500/20 blur-[95px]" />
        <div className="absolute right-[12%] top-14 h-60 w-60 rounded-full bg-cyan-500/15 blur-[100px]" />
        <div className="absolute left-[36%] top-[48%] h-64 w-72 rounded-full bg-purple-600/20 blur-[110px]" />
        <div className="absolute bottom-4 right-[20%] h-56 w-64 rounded-full bg-fuchsia-500/15 blur-[100px]" />
      </div>

      {/* Hero Header matching Glass Dashboard */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Workspace{" "}
              <span className="bg-gradient-to-r from-white via-violet-200 to-purple-300 bg-clip-text text-transparent">
                Settings
              </span>
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.22)]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
              Synced
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Configure your student profile, focus engine defaults, exam alerts,
            and account security.
          </p>
        </div>
      </div>

      {/* Frosted Feedback Toast Banner */}
      {banner && (
        <div
          role={banner.type === "error" ? "alert" : "status"}
          className={
            banner.type === "error"
              ? "glass-card flex items-center justify-between gap-3 rounded-2xl border-rose-400/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
              : "glass-card flex items-center justify-between gap-3 rounded-2xl border-emerald-400/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200"
          }
        >
          <div className="flex items-center gap-2.5">
            {banner.type === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            )}
            <span>{banner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 4-Tab SaaS Frosted Glass Settings Shell */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Sub-Navigation */}
        <aside className="lg:col-span-3">
          <nav
            aria-label="Settings sections"
            className="glass-card flex gap-1.5 overflow-x-auto rounded-2xl p-2 lg:flex-col lg:overflow-visible"
          >
            {SETTINGS_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setBanner(null);
                  }}
                  className={cn(
                    "flex shrink-0 items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer lg:w-full",
                    isActive
                      ? "border-violet-400/55 bg-gradient-to-r from-violet-600/80 to-purple-600/70 text-white shadow-[0_0_20px_rgba(139,92,246,0.45),inset_0_1px_0_rgba(255,255,255,0.28)]"
                      : "border-transparent text-slate-400 hover:bg-white/[0.06] hover:text-white",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive ? "text-white" : "text-slate-400",
                    )}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">{tab.label}</p>
                    <p
                      className={cn(
                        "hidden truncate text-[11px] lg:block",
                        isActive ? "text-violet-100/80" : "text-slate-500",
                      )}
                    >
                      {tab.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Right Active Content Panel */}
        <div className="space-y-6 lg:col-span-9">
          {/* TAB 1: PROFILE & ACADEMIC IDENTITY */}
          {activeTab === "profile" && (
            <>
              <section className="glass-card flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center">
                <div className="flex items-center gap-4">
                  <div
                    className={cn(
                      "flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border font-mono text-xl font-bold",
                      MONOGRAM_GLOW_STYLES[avatarColor],
                    )}
                  >
                    {getInitials(fullName)}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-base font-bold text-white">
                        {fullName || "Student"}
                      </h2>
                      {className.trim() && (
                        <span className="rounded-full border border-violet-400/40 bg-violet-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-violet-200">
                          {className.trim()}
                        </span>
                      )}
                      {streamOrBoard.trim() && (
                        <span className="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-200">
                          {streamOrBoard.trim()}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-400">
                      {profile.email}
                      {schoolName.trim() ? ` • ${schoolName.trim()}` : ""}
                    </p>
                  </div>
                </div>

                {/* Monogram Accent Color Ring Picker */}
                <div className="shrink-0">
                  <p className="mb-1.5 text-[11px] font-medium text-slate-300 sm:text-right">
                    Monogram Accent
                  </p>
                  <div className="flex items-center gap-2">
                    {AVATAR_ACCENT_OPTIONS.map((option) => {
                      const dotGlow =
                        DOT_GLOW_CLASSES[option.value] ??
                        DOT_GLOW_CLASSES.violet;
                      const selected = avatarColor === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-label={`Select ${option.label} monogram accent`}
                          onClick={() => setAvatarColor(option.value)}
                          className={cn(
                            "flex h-6 w-6 items-center justify-center rounded-full border transition-transform cursor-pointer",
                            selected
                              ? "scale-110 border-white ring-2 ring-violet-400/60"
                              : "border-transparent opacity-75 hover:opacity-100",
                          )}
                        >
                          <span
                            className={cn("h-4 w-4 rounded-full", dotGlow)}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              <section className="glass-card rounded-2xl p-6">
                <div className="border-b border-white/[0.08] pb-4">
                  <h3 className="text-sm font-bold tracking-tight text-white">
                    Academic Profile Details
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Displayed across your workspace header, dashboard greeting,
                    and study reports
                  </p>
                </div>

                <form onSubmit={handleSaveIdentity} className="mt-5 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="prof-name"
                        className="block text-xs font-medium text-slate-300"
                      >
                        Full Name <span className="text-rose-400">*</span>
                      </label>
                      <input
                        id="prof-name"
                        type="text"
                        required
                        disabled={isSavingProfile}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Faiz Khan"
                        className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="prof-class"
                        className="block text-xs font-medium text-slate-300"
                      >
                        Class / Grade
                      </label>
                      <input
                        id="prof-class"
                        type="text"
                        disabled={isSavingProfile}
                        value={className}
                        onChange={(e) => setClassName(e.target.value)}
                        placeholder="e.g. Class 12 • Section A"
                        className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="prof-school"
                        className="block text-xs font-medium text-slate-300"
                      >
                        School / Institution
                      </label>
                      <input
                        id="prof-school"
                        type="text"
                        disabled={isSavingProfile}
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        placeholder="e.g. St. Xavier's High School"
                        className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="prof-board"
                        className="block text-xs font-medium text-slate-300"
                      >
                        Board / Stream
                      </label>
                      <input
                        id="prof-board"
                        type="text"
                        disabled={isSavingProfile}
                        value={streamOrBoard}
                        onChange={(e) => setStreamOrBoard(e.target.value)}
                        placeholder="e.g. CBSE • Science (PCM)"
                        className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="prof-session"
                        className="block text-xs font-medium text-slate-300"
                      >
                        Academic Session
                      </label>
                      <input
                        id="prof-session"
                        type="text"
                        disabled={isSavingProfile}
                        value={academicYear}
                        onChange={(e) => setAcademicYear(e.target.value)}
                        placeholder="e.g. 2026–27"
                        className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 font-mono text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="prof-bio"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Academic Target / Bio{" "}
                      <span className="text-slate-500">(Optional)</span>
                    </label>
                    <textarea
                      id="prof-bio"
                      rows={3}
                      disabled={isSavingProfile}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Write your target score, exam goal, or daily study motto..."
                      className="mt-1.5 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
                    />
                  </div>

                  <div className="flex items-center justify-end border-t border-white/[0.08] pt-4">
                    <button
                      type="submit"
                      disabled={isSavingProfile}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(167,139,250,0.75)] disabled:opacity-60 cursor-pointer"
                    >
                      {isSavingProfile ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Saving Profile...</span>
                        </>
                      ) : (
                        "Save Profile Changes"
                      )}
                    </button>
                  </div>
                </form>
              </section>
            </>
          )}

          {/* TAB 2: STUDY & FOCUS ENGINE */}
          {activeTab === "study" && (
            <section className="glass-card rounded-2xl p-6">
              <div className="border-b border-white/[0.08] pb-4">
                <h3 className="text-sm font-bold tracking-tight text-white">
                  Study Goals &amp; Focus Engine
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Controls your daily target line on Analytics and default
                  behavior in Focus Mode
                </p>
              </div>

              <div className="divide-y divide-white/[0.08]">
                <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Daily Self-Study Goal
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Sets the benchmark target line on your Progress Analytics
                      chart
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDailyGoalHours((prev) =>
                          Math.max(0.5, Math.round((prev - 0.5) * 10) / 10),
                        )
                      }
                      aria-label="Decrease daily goal"
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.05] text-slate-300 transition-all hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white cursor-pointer"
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
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.05] text-slate-300 transition-all hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Default Focus Block Duration
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Pre-selected timer length when opening Focus Mode
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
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

                <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Short Break Duration
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Rest interval between focus study blocks
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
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

                <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Enable Strict Lockdown by Default
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Automatically activate fullscreen lock &amp; tab-switch
                      strike detection on start
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={strictLockdownDefault}
                    onClick={() => setStrictLockdownDefault((prev) => !prev)}
                    className={cn(
                      "inline-flex w-fit items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                      strictLockdownDefault
                        ? "border-violet-400/50 bg-violet-500/20 text-violet-200 shadow-[0_0_16px_rgba(139,92,246,0.35)]"
                        : "border-white/[0.08] bg-white/[0.04] text-slate-400 hover:text-white",
                    )}
                  >
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        strictLockdownDefault
                          ? "bg-violet-400 shadow-[0_0_8px_#a78bfa]"
                          : "bg-slate-500",
                      )}
                    />
                    <span>{strictLockdownDefault ? "Enabled" : "Off"}</span>
                  </button>
                </div>

                <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Continuous Completion Alarm
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Ring and vibrate continuously until manually stopped at
                      00:00
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={playTestAlarmChime}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-slate-200 transition-all hover:border-violet-400/45 hover:bg-violet-500/15 hover:text-white cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-violet-300" />
                      <span>Test Ring</span>
                    </button>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={alarmSoundEnabled}
                      onClick={() => setAlarmSoundEnabled((prev) => !prev)}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                        alarmSoundEnabled
                          ? "border-emerald-400/45 bg-emerald-500/15 text-emerald-300 shadow-[0_0_14px_rgba(52,211,153,0.28)]"
                          : "border-white/[0.08] bg-white/[0.04] text-slate-400 hover:text-white",
                      )}
                    >
                      <span>{alarmSoundEnabled ? "On" : "Muted"}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end border-t border-white/[0.08] pt-4">
                <button
                  type="button"
                  disabled={isSavingStudy}
                  onClick={handleSaveStudyPrefs}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(167,139,250,0.75)] disabled:opacity-60 cursor-pointer"
                >
                  {isSavingStudy ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Saving Preferences...</span>
                    </>
                  ) : (
                    "Save Study Preferences"
                  )}
                </button>
              </div>
            </section>
          )}

          {/* TAB 3: SCHEDULE & EXAM ALERTS */}
          {activeTab === "schedule" && (
            <section className="glass-card rounded-2xl p-6">
              <div className="border-b border-white/[0.08] pb-4">
                <h3 className="text-sm font-bold tracking-tight text-white">
                  Timetable &amp; Exam Alert Thresholds
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Customize default slot lengths and urgent exam countdown
                  warnings
                </p>
              </div>

              <div className="divide-y divide-white/[0.08]">
                <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Exam Urgency Highlight Window
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Highlight upcoming exam cards in amber/rose within this
                      countdown window
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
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

                <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Default Class Period Duration
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Default duration suggested when scheduling new timetable
                      classes
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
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

              <div className="flex items-center justify-end border-t border-white/[0.08] pt-4">
                <button
                  type="button"
                  disabled={isSavingSchedule}
                  onClick={handleSaveScheduleAlerts}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(167,139,250,0.75)] disabled:opacity-60 cursor-pointer"
                >
                  {isSavingSchedule ? (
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
          )}

          {/* TAB 4: ACCOUNT, SECURITY & WORKSPACE DATA */}
          {activeTab === "account" && (
            <>
              <section className="glass-card flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-white">
                      {profile.email}
                    </h3>
                    <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                      Verified Student
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Joined {memberSince} • Protected by PostgreSQL Row-Level
                    Security
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isSigningOut}
                  onClick={handleSignOut}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.05] px-4 text-xs font-semibold text-white transition-all hover:border-violet-400/45 hover:bg-white/[0.1] disabled:opacity-50 cursor-pointer"
                >
                  {isSigningOut ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Signing Out...</span>
                    </>
                  ) : (
                    <>
                      <LogOut className="h-3.5 w-3.5 text-violet-300" />
                      <span>Sign Out</span>
                    </>
                  )}
                </button>
              </section>

              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <section className="glass-card rounded-2xl p-6">
                  <div className="flex items-center gap-2.5 border-b border-white/[0.08] pb-4">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-cyan-300/40 bg-cyan-500/20 text-cyan-300">
                      <Mail className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Update Email Address
                      </h3>
                      <p className="text-xs text-slate-400">
                        Change login and OTP verification email
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleEmailChange} className="mt-4 space-y-4">
                    <div>
                      <label
                        htmlFor="acc-new-email"
                        className="block text-xs font-medium text-slate-300"
                      >
                        New Email Address
                      </label>
                      <input
                        id="acc-new-email"
                        type="email"
                        required
                        disabled={isUpdatingEmail}
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        placeholder="newemail@example.com"
                        className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
                      />
                    </div>

                    <div className="flex items-center justify-end border-t border-white/[0.08] pt-4">
                      <button
                        type="submit"
                        disabled={isUpdatingEmail}
                        className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.06] px-4 text-xs font-semibold text-white transition-all hover:border-violet-400/45 hover:bg-violet-500/20 disabled:opacity-50 cursor-pointer"
                      >
                        {isUpdatingEmail ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Sending Link...</span>
                          </>
                        ) : (
                          "Send Verification"
                        )}
                      </button>
                    </div>
                  </form>
                </section>

                <section className="glass-card rounded-2xl p-6">
                  <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-300/40 bg-amber-500/20 text-amber-300">
                        <Lock className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-white">
                          Change Password
                        </h3>
                        <p className="text-xs text-slate-400">
                          Minimum 8 characters required
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? "Hide passwords" : "Show passwords"
                      }
                      className="rounded-lg border border-white/[0.08] bg-white/[0.04] p-1.5 text-slate-300 hover:bg-white/[0.1] hover:text-white cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  <form
                    onSubmit={handlePasswordChange}
                    className="mt-4 space-y-4"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="acc-new-pass"
                          className="block text-xs font-medium text-slate-300"
                        >
                          New Password
                        </label>
                        <input
                          id="acc-new-pass"
                          type={showPassword ? "text" : "password"}
                          required
                          minLength={8}
                          autoComplete="new-password"
                          disabled={isUpdatingPassword}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Min. 8 chars"
                          className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="acc-confirm-pass"
                          className="block text-xs font-medium text-slate-300"
                        >
                          Confirm Password
                        </label>
                        <input
                          id="acc-confirm-pass"
                          type={showPassword ? "text" : "password"}
                          required
                          minLength={8}
                          autoComplete="new-password"
                          disabled={isUpdatingPassword}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Repeat password"
                          className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
                        />
                      </div>
                    </div>

                    {newPassword.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400">
                            Password Strength
                          </span>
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
                        className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.06] px-4 text-xs font-semibold text-white transition-all hover:border-violet-400/45 hover:bg-violet-500/20 disabled:opacity-50 cursor-pointer"
                      >
                        {isUpdatingPassword ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Updating...</span>
                          </>
                        ) : (
                          "Update Password"
                        )}
                      </button>
                    </div>
                  </form>
                </section>
              </div>

              <section className="glass-card flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Export StudyOS Backup
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Download a complete JSON snapshot of your subjects,
                    timetable, tasks, exams, and focus logs
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleExportBackup}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-violet-400/40 bg-violet-500/15 px-4 text-xs font-semibold text-violet-200 shadow-[0_0_16px_rgba(139,92,246,0.28)] transition-all hover:bg-violet-500/25 disabled:opacity-50 cursor-pointer"
                >
                  {isExporting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Preparing...</span>
                    </>
                  ) : (
                    <>
                      <Download className="h-3.5 w-3.5" />
                      <span>Export JSON</span>
                    </>
                  )}
                </button>
              </section>

              {/* Frosted Rose Danger Zone Card */}
              <section className="glass-card rounded-2xl border-rose-400/35 bg-gradient-to-br from-rose-500/[0.08] via-[#0f172a]/60 to-pink-500/[0.05] p-6">
                <div className="border-b border-rose-400/20 pb-3.5">
                  <h3 className="text-sm font-bold text-rose-300">
                    Danger Zone
                  </h3>
                  <p className="mt-0.5 text-xs text-rose-200/75">
                    Irreversible cleanup and permanent account deletion actions
                  </p>
                </div>

                <div className="divide-y divide-rose-400/15">
                  <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs font-semibold text-white">
                        Clear Completed Homework &amp; Tasks
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Permanently removes all tasks marked as completed
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDangerAction("clear_tasks")}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 text-xs font-semibold text-rose-200 transition-all hover:bg-rose-500/25 hover:text-white cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Clear Completed</span>
                    </button>
                  </div>

                  <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs font-semibold text-white">
                        Reset All Focus Session Logs
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Deletes all recorded focus hours and resets analytics
                        charts to zero
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDangerAction("reset_sessions")}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 text-xs font-semibold text-rose-200 transition-all hover:bg-rose-500/25 hover:text-white cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Reset Focus Logs</span>
                    </button>
                  </div>

                  <div className="flex flex-col justify-between gap-3 pt-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs font-semibold text-rose-300">
                        Delete Account Permanently
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Permanently deletes your profile, subjects, timetable,
                        tasks, exams, and login access
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setDeleteConfirmText("");
                        setDeleteModalOpen(true);
                      }}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-400/50 bg-gradient-to-r from-rose-600 to-pink-600 px-3.5 text-xs font-semibold text-white shadow-[0_0_18px_rgba(244,63,94,0.4)] transition-all hover:from-rose-500 hover:to-pink-500 cursor-pointer"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>Delete Account</span>
                    </button>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>
      </div>

      {/* Partial Data Reset Confirmation Modal */}
      <Modal
        open={Boolean(dangerAction)}
        onClose={() => {
          if (!isExecutingDanger) setDangerAction(null);
        }}
        title={
          dangerAction === "clear_tasks"
            ? "Clear Completed Tasks"
            : "Reset All Focus Session Logs"
        }
        description="This action permanently deletes records from your PostgreSQL database."
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-slate-300">
            {dangerAction === "clear_tasks"
              ? "Are you sure you want to permanently delete all completed tasks? Pending tasks will not be affected."
              : "Are you sure you want to delete all logged study sessions? Your weekly progress bars and analytics charts will reset to 0h."}
          </p>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={isExecutingDanger}
              onClick={() => setDangerAction(null)}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isExecutingDanger}
              onClick={handleConfirmDangerAction}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-rose-400/45 bg-gradient-to-r from-rose-600 to-pink-600 px-4 text-xs font-semibold text-white shadow-[0_0_20px_rgba(244,63,94,0.45)] transition-all hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 cursor-pointer"
            >
              {isExecutingDanger ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                "Confirm Delete"
              )}
            </button>
          </div>
        </div>
      </Modal>

      {/* Permanent Account Delete Modal */}
      <Modal
        open={deleteModalOpen}
        onClose={() => {
          if (!isDeletingAccount) setDeleteModalOpen(false);
        }}
        title="Permanently Delete StudyOS Account"
        description="This action cannot be undone. All academic records and authentication credentials will be wiped."
      >
        <form onSubmit={handlePermanentAccountDelete} className="space-y-4">
          <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs leading-relaxed text-rose-200 backdrop-blur-md">
            Your account{" "}
            <span className="font-semibold text-white">{profile.email}</span>{" "}
            and all associated subjects, timetable slots, tasks, exams, and
            focus sessions will be erased immediately.
          </div>

          <div>
            <label
              htmlFor="confirm-delete-account"
              className="block text-xs font-medium text-slate-300"
            >
              Type{" "}
              <span className="font-mono font-bold text-rose-400">DELETE</span>{" "}
              to confirm
            </label>
            <input
              id="confirm-delete-account"
              type="text"
              required
              autoComplete="off"
              disabled={isDeletingAccount}
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 font-mono text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-rose-400/60 focus:bg-white/[0.07] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={isDeletingAccount}
              onClick={() => setDeleteModalOpen(false)}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                isDeletingAccount || deleteConfirmText.trim() !== "DELETE"
              }
              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-rose-400/50 bg-gradient-to-r from-rose-600 to-pink-600 px-4 text-xs font-semibold text-white shadow-[0_0_20px_rgba(244,63,94,0.45)] transition-all hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 cursor-pointer"
            >
              {isDeletingAccount ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Deleting Account...</span>
                </>
              ) : (
                "Permanently Delete Account"
              )}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
