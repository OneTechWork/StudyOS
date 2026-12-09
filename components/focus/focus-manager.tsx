"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Plus,
  Trash2,
  Clock,
  Timer,
  AlertCircle,
  Loader2,
  Sparkles,
  ShieldAlert,
  Lock,
  Maximize2,
  BellRing,
  Smartphone,
  Flame,
} from "lucide-react";
import type { Subject, SubjectColor } from "@/types";
import { cn } from "@/lib/utils";
import {
  FOCUS_PRESETS,
  type FocusDefaults,
  type FocusPreset,
  type FocusSummaryStats,
  type StudySessionItem,
} from "@/lib/constants/focus";
import {
  logStudySessionAction,
  deleteStudySessionAction,
} from "@/lib/actions/study-sessions";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast-provider";

export interface FocusManagerProps {
  subjects: Subject[];
  sessions: StudySessionItem[];
  stats?: FocusSummaryStats;
  focusDefaults?: FocusDefaults;
}

interface PendingAlarmCompletion {
  minutes: number;
  startedAtISO: string | null;
  isBreak: boolean;
  strikes: number;
  subjectId: string;
}

type PendingModeSwitch =
  | { kind: "preset"; preset: FocusPreset }
  | { kind: "custom"; minutes: number };

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
}

const SESSION_GOAL_STORAGE_KEY = "studyos_focus_goal_note";
const SESSION_SUBJECT_STORAGE_KEY = "studyos_focus_subject_id";

const DOT_GLOW_CLASSES: Record<SubjectColor, string> = {
  violet: "bg-violet-400 shadow-[0_0_8px_#a78bfa]",
  blue: "bg-sky-400 shadow-[0_0_8px_#38bdf8]",
  emerald: "bg-emerald-400 shadow-[0_0_8px_#34d399]",
  amber: "bg-amber-400 shadow-[0_0_8px_#fbbf24]",
  rose: "bg-pink-400 shadow-[0_0_8px_#f472b6]",
  cyan: "bg-cyan-400 shadow-[0_0_8px_#22d3ee]",
};

function formatSecondsMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatDurationMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}

function getStartOfTodayMs(): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now.getTime();
}

function getStartOfWeekMs(): number {
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  now.setHours(0, 0, 0, 0);
  now.setDate(now.getDate() + diffToMonday);
  return now.getTime();
}

function triggerAlarmPulse(
  audioCtx: AudioContext | null,
  soundEnabled: boolean,
) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate([400, 180, 400, 180, 600]);
    } catch {
      // Ignore unsupported vibration
    }
  }

  if (!soundEnabled || !audioCtx) return;

  try {
    if (audioCtx.state === "suspended") {
      void audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const notes = [880, 1046.5, 1318.5];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.16;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.28, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start(start);
      osc.stop(start + 0.3);
    });
  } catch {
    // Ignore audio context errors
  }
}

export function FocusManager({
  subjects,
  sessions,
  stats,
  focusDefaults,
}: FocusManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const initialFocusMinutes = Math.max(
    5,
    Math.min(180, Math.round(focusDefaults?.defaultFocusMinutes ?? 25)),
  );
  const initialBreakMinutes = Math.max(
    1,
    Math.min(60, Math.round(focusDefaults?.defaultBreakMinutes ?? 5)),
  );
  const alarmSoundEnabled = focusDefaults?.alarmSoundEnabled ?? true;

  const resolvedPresets = React.useMemo<ReadonlyArray<FocusPreset>>(
    () =>
      FOCUS_PRESETS.map((preset) => {
        if (preset.id === "pomodoro") {
          return {
            ...preset,
            minutes: initialFocusMinutes,
            description: `${initialFocusMinutes} min focused study block`,
          };
        }
        if (preset.id === "break") {
          return {
            ...preset,
            minutes: initialBreakMinutes,
            description: `${initialBreakMinutes} min rest (not logged as study time)`,
          };
        }
        return preset;
      }),
    [initialFocusMinutes, initialBreakMinutes],
  );

  // Timer Configuration State
  const [activePresetId, setActivePresetId] =
    React.useState<FocusPreset["id"]>("pomodoro");
  const [customMinutesInput, setCustomMinutesInput] = React.useState("30");
  const [isCustomMode, setIsCustomMode] = React.useState(false);
  const [strictMode, setStrictMode] = React.useState(
    focusDefaults?.strictLockdownDefault ?? true,
  );

  const [selectedSubjectId, setSelectedSubjectId] = React.useState<string>(
    subjects[0]?.id ?? "",
  );
  const [sessionGoal, setSessionGoal] = React.useState("");
  const hasHydratedStorageRef = React.useRef(false);

  // Restore draft session note & subject choice once after hydration so
  // router refreshes do not reset an active/paused selection.
  React.useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      try {
        const savedGoal = window.sessionStorage.getItem(
          SESSION_GOAL_STORAGE_KEY,
        );
        if (savedGoal) {
          setSessionGoal(savedGoal);
        }
        const savedSubjectId = window.sessionStorage.getItem(
          SESSION_SUBJECT_STORAGE_KEY,
        );
        if (
          savedSubjectId !== null &&
          (savedSubjectId === "" ||
            subjects.some((subject) => subject.id === savedSubjectId))
        ) {
          setSelectedSubjectId(savedSubjectId);
        }
      } catch {
        // Ignore storage access errors
      } finally {
        hasHydratedStorageRef.current = true;
      }
    });

    return () => window.cancelAnimationFrame(frameId);
    // Run once after initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    if (!hasHydratedStorageRef.current) return;
    try {
      window.sessionStorage.setItem(SESSION_GOAL_STORAGE_KEY, sessionGoal);
    } catch {
      // Ignore storage write errors
    }
  }, [sessionGoal]);

  React.useEffect(() => {
    if (!hasHydratedStorageRef.current) return;
    try {
      window.sessionStorage.setItem(
        SESSION_SUBJECT_STORAGE_KEY,
        selectedSubjectId,
      );
    } catch {
      // Ignore storage write errors
    }
  }, [selectedSubjectId]);

  // Timer Execution State
  const [plannedSeconds, setPlannedSeconds] = React.useState(
    initialFocusMinutes * 60,
  );
  const [remainingSeconds, setRemainingSeconds] = React.useState(
    initialFocusMinutes * 60,
  );
  const [isRunning, setIsRunning] = React.useState(false);
  const [hasActiveSession, setHasActiveSession] = React.useState(false);
  const [pendingModeSwitch, setPendingModeSwitch] =
    React.useState<PendingModeSwitch | null>(null);
  const [isSavingSession, setIsSavingSession] = React.useState(false);

  // Strict Lockdown & Distraction Detection State
  const [lockdownActive, setLockdownActive] = React.useState(false);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [distractionStrikes, setDistractionStrikes] = React.useState(0);
  const [distractionWarning, setDistractionWarning] = React.useState<
    string | null
  >(null);

  // 3-Second Hold-to-Quit State
  const [holdProgress, setHoldProgress] = React.useState(0);
  const holdIntervalRef = React.useRef<number | null>(null);

  // Continuous Alarm State
  const [pendingAlarm, setPendingAlarm] =
    React.useState<PendingAlarmCompletion | null>(null);
  const audioCtxRef = React.useRef<AudioContext | null>(null);
  const alarmLoopRef = React.useRef<number | null>(null);

  // Refs for drift-free timing & wake lock
  const endTimestampRef = React.useRef<number | null>(null);
  const sessionStartIsoRef = React.useRef<string | null>(null);
  const activeSessionSubjectIdRef = React.useRef<string>("");
  const completionTriggeredRef = React.useRef(false);
  const wakeLockRef = React.useRef<WakeLockSentinelLike | null>(null);
  const strikesRef = React.useRef(0);
  const abortLockdownRef = React.useRef<() => Promise<void>>(async () => {});

  // Manual Log Modal State
  const [manualModalOpen, setManualModalOpen] = React.useState(false);
  const [manualSubjectId, setManualSubjectId] = React.useState<string>(
    subjects[0]?.id ?? "",
  );
  const [manualMinutes, setManualMinutes] = React.useState("45");
  const [isLoggingManual, setIsLoggingManual] = React.useState(false);
  const [manualError, setManualError] = React.useState<string | null>(null);

  // Delete Session State
  const [deletingSession, setDeletingSession] =
    React.useState<StudySessionItem | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const activePreset = React.useMemo(
    () =>
      resolvedPresets.find((p) => p.id === activePresetId) ??
      resolvedPresets[0],
    [resolvedPresets, activePresetId],
  );

  const isBreakSession = !isCustomMode && activePreset.isBreak;

  const subjectById = React.useMemo(() => {
    const map = new Map<string, Subject>();
    for (const subject of subjects) {
      map.set(subject.id, subject);
    }
    return map;
  }, [subjects]);

  // Summary Stats (prefer uncapped server totals, fall back to session slice)
  const focusedTodayMinutes = React.useMemo(() => {
    if (stats) return stats.focusedTodayMinutes;
    const todayStartMs = getStartOfTodayMs();
    return sessions
      .filter((s) => new Date(s.startedAt).getTime() >= todayStartMs)
      .reduce((sum, s) => sum + s.durationMinutes, 0);
  }, [stats, sessions]);

  const focusedWeekMinutes = React.useMemo(() => {
    if (stats) return stats.focusedWeekMinutes;
    const weekStartMs = getStartOfWeekMs();
    return sessions
      .filter((s) => new Date(s.startedAt).getTime() >= weekStartMs)
      .reduce((sum, s) => sum + s.durationMinutes, 0);
  }, [stats, sessions]);

  const totalSessionsCount = stats?.totalSessionsCount ?? sessions.length;

  // AudioContext initialization on user gesture
  const ensureAudioUnlocked = React.useCallback(() => {
    if (typeof window === "undefined" || !alarmSoundEnabled) return null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;

      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === "suspended") {
        void audioCtxRef.current.resume();
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, [alarmSoundEnabled]);

  // Fullscreen & Wake Lock Helpers
  const enterFullscreenSafe = React.useCallback(async () => {
    if (typeof document === "undefined") return;
    try {
      if (
        !document.fullscreenElement &&
        document.documentElement.requestFullscreen
      ) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      }
    } catch {
      // Browser blocked or unsupported; overlay lockdown still works
    }
  }, []);

  const exitFullscreenSafe = React.useCallback(async () => {
    if (typeof document === "undefined") return;
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore exit errors
    } finally {
      setIsFullscreen(false);
    }
  }, []);

  const requestWakeLockSafe = React.useCallback(async () => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    try {
      const navWithWakeLock = navigator as unknown as {
        wakeLock?: {
          request: (type: "screen") => Promise<WakeLockSentinelLike>;
        };
      };
      if (navWithWakeLock.wakeLock && !wakeLockRef.current) {
        wakeLockRef.current = await navWithWakeLock.wakeLock.request("screen");
      }
    } catch {
      // Ignore wake lock rejection
    }
  }, []);

  const releaseWakeLockSafe = React.useCallback(async () => {
    try {
      if (wakeLockRef.current && !wakeLockRef.current.released) {
        await wakeLockRef.current.release();
      }
    } catch {
      // Ignore release errors
    } finally {
      wakeLockRef.current = null;
    }
  }, []);

  // Continuous Alarm Loop Management
  const stopContinuousAlarm = React.useCallback(() => {
    if (alarmLoopRef.current !== null) {
      window.clearInterval(alarmLoopRef.current);
      alarmLoopRef.current = null;
    }
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate(0);
      } catch {
        // Ignore
      }
    }
  }, []);

  const startContinuousAlarm = React.useCallback(() => {
    stopContinuousAlarm();
    const ctx = ensureAudioUnlocked();
    triggerAlarmPulse(ctx, alarmSoundEnabled);
    alarmLoopRef.current = window.setInterval(() => {
      triggerAlarmPulse(audioCtxRef.current, alarmSoundEnabled);
    }, 1500);
  }, [alarmSoundEnabled, ensureAudioUnlocked, stopContinuousAlarm]);

  const stopAlarmRef = React.useRef(stopContinuousAlarm);
  const releaseWakeLockRef = React.useRef(releaseWakeLockSafe);
  React.useEffect(() => {
    stopAlarmRef.current = stopContinuousAlarm;
    releaseWakeLockRef.current = releaseWakeLockSafe;
  }, [stopContinuousAlarm, releaseWakeLockSafe]);

  // Cleanup strictly on unmount
  React.useEffect(() => {
    return () => {
      stopAlarmRef.current();
      void releaseWakeLockRef.current();
      if (holdIntervalRef.current !== null) {
        window.clearInterval(holdIntervalRef.current);
        holdIntervalRef.current = null;
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        void audioCtxRef.current.close().catch(() => null);
        audioCtxRef.current = null;
      }
      if (typeof document !== "undefined" && document.fullscreenElement) {
        void document.exitFullscreen?.().catch(() => null);
      }
    };
  }, []);

  // Strict Lockdown Distraction Listeners (Tab Switch, Fullscreen Exit, Tab Close)
  React.useEffect(() => {
    if (!isRunning || !lockdownActive) return;

    const recordStrike = (reason: string) => {
      strikesRef.current += 1;
      setDistractionStrikes(strikesRef.current);
      setDistractionWarning(reason);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        recordStrike(
          "You left StudyOS during an active focus lockdown. Stay on this screen until the timer finishes.",
        );
      } else {
        void requestWakeLockSafe();
      }
    };

    const handleFullscreenChange = () => {
      const currentlyFullscreen = Boolean(document.fullscreenElement);
      setIsFullscreen(currentlyFullscreen);
      if (!currentlyFullscreen) {
        recordStrike(
          "Fullscreen mode was exited early. Click 'Re-enter Fullscreen' to lock your screen again.",
        );
      }
    };

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [isRunning, lockdownActive, requestWakeLockSafe]);

  // Drift-free countdown interval
  React.useEffect(() => {
    if (!isRunning) return;

    const interval = window.setInterval(() => {
      if (!endTimestampRef.current) return;

      const diffMs = endTimestampRef.current - Date.now();
      const nextRemaining = Math.max(0, Math.ceil(diffMs / 1000));
      setRemainingSeconds(nextRemaining);

      if (nextRemaining === 0 && !completionTriggeredRef.current) {
        completionTriggeredRef.current = true;
        setIsRunning(false);
        endTimestampRef.current = null;
        void releaseWakeLockSafe();

        const completedMins = Math.max(1, Math.round(plannedSeconds / 60));
        const startedAt = sessionStartIsoRef.current;
        const capturedSubjectId = activeSessionSubjectIdRef.current;
        sessionStartIsoRef.current = null;
        activeSessionSubjectIdRef.current = "";
        setHasActiveSession(false);

        setPendingAlarm({
          minutes: completedMins,
          startedAtISO: startedAt,
          isBreak: isBreakSession,
          strikes: strikesRef.current,
          subjectId: capturedSubjectId,
        });
        startContinuousAlarm();
      }
    }, 250);

    return () => window.clearInterval(interval);
  }, [
    isRunning,
    plannedSeconds,
    isBreakSession,
    releaseWakeLockSafe,
    startContinuousAlarm,
  ]);

  const persistStudySession = React.useCallback(
    async (
      minutesCompleted: number,
      startedAtISO: string | null,
      strikesCount: number,
      capturedSubjectId?: string,
    ) => {
      if (minutesCompleted < 1) return;

      const resolvedSubjectId =
        typeof capturedSubjectId === "string"
          ? capturedSubjectId
          : selectedSubjectId;

      let timeZone: string | undefined;
      try {
        timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      } catch {
        timeZone = undefined;
      }

      setIsSavingSession(true);
      try {
        const result = await logStudySessionAction({
          subjectId: resolvedSubjectId || null,
          durationMinutes: minutesCompleted,
          startedAt: startedAtISO ?? new Date().toISOString(),
          source: "timer",
          timeZone,
        });

        if (!result.success) {
          showToast(result.error ?? "Failed to log study session.", "error");
        } else {
          const subjectName = resolvedSubjectId
            ? (subjectById.get(resolvedSubjectId)?.name ?? "General Study")
            : "General Study";
          const strikeSuffix =
            strikesCount === 0
              ? " • Zero distractions!"
              : ` • ${strikesCount} distraction ${strikesCount === 1 ? "strike" : "strikes"}`;

          showToast(
            `Logged ${minutesCompleted} min focus session for ${subjectName}${strikeSuffix}`,
            "success",
          );
          router.refresh();
        }
      } catch {
        showToast("Network error while saving focus session.", "error");
      } finally {
        setIsSavingSession(false);
      }
    },
    [selectedSubjectId, subjectById, showToast, router],
  );

  const handleStopAlarmAndSave = async () => {
    if (!pendingAlarm || isSavingSession) return;

    stopContinuousAlarm();
    const completed = pendingAlarm;
    setPendingAlarm(null);
    setLockdownActive(false);
    setHasActiveSession(false);
    setDistractionWarning(null);
    setRemainingSeconds(plannedSeconds);
    await exitFullscreenSafe();

    if (completed.isBreak) {
      showToast(
        "Break finished! Ready for your next focus session.",
        "success",
      );
      return;
    }

    await persistStudySession(
      completed.minutes,
      completed.startedAtISO,
      completed.strikes,
      completed.subjectId,
    );
  };

  const handleDismissAlarmWithoutSaving = async () => {
    stopContinuousAlarm();
    setPendingAlarm(null);
    setLockdownActive(false);
    setHasActiveSession(false);
    setDistractionWarning(null);
    setRemainingSeconds(plannedSeconds);
    await exitFullscreenSafe();
  };

  const applyPresetImmediately = (preset: FocusPreset) => {
    endTimestampRef.current = null;
    sessionStartIsoRef.current = null;
    activeSessionSubjectIdRef.current = "";
    completionTriggeredRef.current = false;
    setHasActiveSession(false);

    setIsCustomMode(false);
    setActivePresetId(preset.id);
    const secs = preset.minutes * 60;
    setPlannedSeconds(secs);
    setRemainingSeconds(secs);
  };

  const applyCustomMinutesImmediately = (parsedMinutes: number) => {
    setCustomMinutesInput(String(parsedMinutes));
    endTimestampRef.current = null;
    sessionStartIsoRef.current = null;
    activeSessionSubjectIdRef.current = "";
    completionTriggeredRef.current = false;
    setHasActiveSession(false);

    setIsCustomMode(true);
    const secs = parsedMinutes * 60;
    setPlannedSeconds(secs);
    setRemainingSeconds(secs);
    return secs;
  };

  const handleSelectPreset = (preset: FocusPreset) => {
    if (isRunning) return;
    if (
      sessionStartIsoRef.current !== null &&
      Math.floor(Math.max(0, plannedSeconds - remainingSeconds) / 60) >= 1
    ) {
      setPendingModeSwitch({ kind: "preset", preset });
      return;
    }
    applyPresetImmediately(preset);
  };

  const parseCustomMinutesSafe = (rawInput: string): number => {
    const trimmed = rawInput.trim();
    if (trimmed === "") return 30;
    const rawNum = Number(trimmed);
    if (Number.isNaN(rawNum)) return 30;
    return Math.max(1, Math.min(180, Math.round(rawNum)));
  };

  const handleApplyCustomMinutes = () => {
    if (isRunning) return;
    const parsed = parseCustomMinutesSafe(customMinutesInput);
    if (
      sessionStartIsoRef.current !== null &&
      Math.floor(Math.max(0, plannedSeconds - remainingSeconds) / 60) >= 1
    ) {
      setPendingModeSwitch({ kind: "custom", minutes: parsed });
      return 0;
    }
    return applyCustomMinutesImmediately(parsed);
  };

  const handleStart = async () => {
    if (isRunning || isSavingSession || pendingAlarm) return;

    ensureAudioUnlocked();
    await requestWakeLockSafe();

    let effectivePlannedSeconds = plannedSeconds;
    let baseRemaining =
      remainingSeconds > 0 ? remainingSeconds : plannedSeconds;

    // If user typed a custom duration while custom mode is active and hasn't clicked Set Min yet
    if (
      isCustomMode &&
      !sessionStartIsoRef.current &&
      remainingSeconds === plannedSeconds
    ) {
      const parsed = parseCustomMinutesSafe(customMinutesInput);
      const applied = applyCustomMinutesImmediately(parsed);
      if (applied) {
        effectivePlannedSeconds = applied;
        baseRemaining = applied;
      }
    }

    if (remainingSeconds === 0) {
      setRemainingSeconds(effectivePlannedSeconds);
    }

    if (!sessionStartIsoRef.current) {
      sessionStartIsoRef.current = new Date().toISOString();
      activeSessionSubjectIdRef.current = isBreakSession
        ? ""
        : selectedSubjectId;
      strikesRef.current = 0;
      setDistractionStrikes(0);
      setDistractionWarning(null);
      setHasActiveSession(true);
    }

    completionTriggeredRef.current = false;
    endTimestampRef.current = Date.now() + baseRemaining * 1000;
    setIsRunning(true);

    if (strictMode && !isBreakSession) {
      setLockdownActive(true);
      await enterFullscreenSafe();
    }
  };

  const handlePause = async () => {
    if (!isRunning) return;
    if (endTimestampRef.current) {
      const nextRemaining = Math.max(
        0,
        Math.ceil((endTimestampRef.current - Date.now()) / 1000),
      );
      setRemainingSeconds(nextRemaining);
    }
    endTimestampRef.current = null;
    setIsRunning(false);
    await releaseWakeLockSafe();
  };

  const handleReset = async () => {
    setIsRunning(false);
    setLockdownActive(false);
    setHasActiveSession(false);
    setPendingModeSwitch(null);
    setDistractionWarning(null);
    endTimestampRef.current = null;
    sessionStartIsoRef.current = null;
    activeSessionSubjectIdRef.current = "";
    completionTriggeredRef.current = false;
    strikesRef.current = 0;
    setDistractionStrikes(0);
    setRemainingSeconds(plannedSeconds);
    await releaseWakeLockSafe();
    await exitFullscreenSafe();
  };

  const elapsedSeconds = Math.max(0, plannedSeconds - remainingSeconds);
  const elapsedWholeMinutes = Math.floor(elapsedSeconds / 60);

  const handleAbortOrFinishLockdown = React.useCallback(async () => {
    const liveRemaining = endTimestampRef.current
      ? Math.max(0, Math.ceil((endTimestampRef.current - Date.now()) / 1000))
      : remainingSeconds;
    const liveElapsedMinutes = Math.floor(
      Math.max(0, plannedSeconds - liveRemaining) / 60,
    );

    setIsRunning(false);
    setLockdownActive(false);
    setHasActiveSession(false);
    setDistractionWarning(null);
    endTimestampRef.current = null;
    completionTriggeredRef.current = true;
    await releaseWakeLockSafe();
    await exitFullscreenSafe();

    const startedAt = sessionStartIsoRef.current;
    const capturedSubjectId = activeSessionSubjectIdRef.current;
    const strikes = strikesRef.current;
    sessionStartIsoRef.current = null;
    activeSessionSubjectIdRef.current = "";
    strikesRef.current = 0;
    setDistractionStrikes(0);
    setRemainingSeconds(plannedSeconds);

    if (!isBreakSession && liveElapsedMinutes >= 1) {
      await persistStudySession(
        liveElapsedMinutes,
        startedAt,
        strikes,
        capturedSubjectId,
      );
    } else {
      showToast(
        "Focus lockdown ended before 1 full minute — session was not logged.",
        "error",
      );
    }
  }, [
    exitFullscreenSafe,
    isBreakSession,
    persistStudySession,
    plannedSeconds,
    releaseWakeLockSafe,
    remainingSeconds,
    showToast,
  ]);

  React.useEffect(() => {
    abortLockdownRef.current = handleAbortOrFinishLockdown;
  }, [handleAbortOrFinishLockdown]);

  // 3-Second Hold Button Handlers (uses latest abort callback ref to prevent stale closures)
  const startHoldToQuit = () => {
    if (holdIntervalRef.current !== null) return;
    const startedAt = Date.now();
    const holdDurationMs = 3000;

    holdIntervalRef.current = window.setInterval(() => {
      const pct = Math.min(
        100,
        Math.round(((Date.now() - startedAt) / holdDurationMs) * 100),
      );
      setHoldProgress(pct);

      if (pct >= 100) {
        if (holdIntervalRef.current !== null) {
          window.clearInterval(holdIntervalRef.current);
          holdIntervalRef.current = null;
        }
        setHoldProgress(0);
        void abortLockdownRef.current();
      }
    }, 40);
  };

  const cancelHoldToQuit = () => {
    if (holdIntervalRef.current !== null) {
      window.clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
    setHoldProgress(0);
  };

  const handleManualLogSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (isLoggingManual) return;

    const mins = Math.round(Number(manualMinutes));
    if (Number.isNaN(mins) || mins < 1 || mins > 600) {
      setManualError("Enter a valid duration between 1 and 600 minutes.");
      return;
    }

    setManualError(null);
    setIsLoggingManual(true);

    try {
      let timeZone: string | undefined;
      try {
        timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      } catch {
        timeZone = undefined;
      }

      const result = await logStudySessionAction({
        subjectId: manualSubjectId || null,
        durationMinutes: mins,
        source: "manual",
        timeZone,
      });

      if (!result.success) {
        setManualError(result.error ?? "Unable to log study session.");
        setIsLoggingManual(false);
        return;
      }

      setManualModalOpen(false);
      showToast(`Logged ${mins} min study session.`, "success");
      router.refresh();
    } catch {
      setManualError("Network error while logging session.");
    } finally {
      setIsLoggingManual(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingSession || isDeleting) return;

    setIsDeleting(true);
    try {
      const result = await deleteStudySessionAction(deletingSession.id);
      if (!result.success) {
        showToast(result.error ?? "Unable to delete session.", "error");
      } else {
        showToast("Study session removed.", "success");
        router.refresh();
      }
    } catch {
      showToast("Network error while deleting session.", "error");
    } finally {
      setIsDeleting(false);
      setDeletingSession(null);
    }
  };

  const progressPercent =
    plannedSeconds > 0
      ? Math.min(100, Math.round((elapsedSeconds / plannedSeconds) * 100))
      : 0;

  // SVG Ring Geometry
  const ringRadius = 112;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset =
    ringCircumference - (progressPercent / 100) * ringCircumference;

  const activeSubject = selectedSubjectId
    ? subjectById.get(selectedSubjectId)
    : undefined;
  const activeSubjectDot = activeSubject
    ? (DOT_GLOW_CLASSES[activeSubject.color] ?? DOT_GLOW_CLASSES.violet)
    : "bg-violet-400 shadow-[0_0_8px_#a78bfa]";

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
              Focus{" "}
              <span className="bg-gradient-to-r from-white via-violet-200 to-purple-300 bg-clip-text text-transparent">
                Mode
              </span>
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.22)]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
              Synced
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Lock into distraction-free deep study sessions with automatic
            progress logging.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setManualSubjectId(selectedSubjectId || subjects[0]?.id || "");
            setManualMinutes("45");
            setManualError(null);
            setManualModalOpen(true);
          }}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-white/[0.12] bg-white/[0.05] px-4 text-xs font-semibold text-white backdrop-blur-xl transition-all hover:border-violet-400/50 hover:bg-violet-500/15 hover:shadow-[0_0_20px_rgba(139,92,246,0.35)] cursor-pointer"
        >
          <Plus className="h-4 w-4 text-violet-300" />
          <span>Log Session Manually</span>
        </button>
      </div>

      {/* Top 3 Frosted Glass KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-300/90">
                Focused Today
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {formatDurationMinutes(focusedTodayMinutes)}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/40 bg-gradient-to-br from-cyan-400/30 to-teal-500/20 text-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.42)]">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-cyan-300">
            Deep focus logged today
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-300/90">
                Focused This Week
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {formatDurationMinutes(focusedWeekMinutes)}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-300/45 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-300 shadow-[0_0_22px_rgba(139,92,246,0.5)]">
              <Flame className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-violet-300">
            Weekly study momentum
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-300/90">
                Logged Sessions
              </p>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {totalSessionsCount}
              </p>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-300/40 bg-gradient-to-br from-emerald-400/30 to-teal-500/20 text-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.42)]">
              <Timer className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium text-emerald-300">
            Completed study blocks
          </p>
        </div>
      </div>

      {/* Main Grid: Left Frosted Timer Console + Right Recent Sessions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Timer Console */}
        <section className="glass-card rounded-2xl p-6 lg:col-span-7">
          {/* Mode Preset Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {resolvedPresets.map((preset) => {
              const isSelected = !isCustomMode && activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isRunning}
                  onClick={() => handleSelectPreset(preset)}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50",
                    isSelected
                      ? "border-violet-400/55 bg-gradient-to-r from-violet-600/85 to-purple-600/75 text-white shadow-[0_0_18px_rgba(139,92,246,0.48)]"
                      : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-violet-400/35 hover:bg-white/[0.07] hover:text-white",
                  )}
                >
                  {preset.label} ({preset.minutes}m)
                </button>
              );
            })}

            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                max={180}
                disabled={isRunning}
                aria-label="Custom timer minutes"
                value={customMinutesInput}
                onChange={(e) => setCustomMinutesInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleApplyCustomMinutes();
                  }
                }}
                className="h-8 w-16 rounded-full border border-white/[0.1] bg-white/[0.05] px-2 text-center font-mono text-xs text-white backdrop-blur-md focus:border-violet-400/60 focus:outline-none disabled:opacity-50"
              />
              <button
                type="button"
                disabled={isRunning}
                onClick={handleApplyCustomMinutes}
                className={cn(
                  "h-8 rounded-full border px-3 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50",
                  isCustomMode
                    ? "border-violet-400/55 bg-gradient-to-r from-violet-600/85 to-purple-600/75 text-white shadow-[0_0_18px_rgba(139,92,246,0.48)]"
                    : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-violet-400/35 hover:bg-white/[0.07] hover:text-white",
                )}
              >
                Set Min
              </button>
            </div>
          </div>

          {/* Strict Lockdown Toggle Bar */}
          {!isBreakSession && (
            <div className="glass-subcard mt-4 flex flex-col justify-between gap-2.5 rounded-2xl px-4 py-3 sm:flex-row sm:items-center">
              <div className="flex items-start gap-2.5">
                <Lock
                  className={cn(
                    "mt-0.5 h-4 w-4 shrink-0",
                    strictMode
                      ? "text-violet-300 drop-shadow-[0_0_8px_rgba(167,139,250,0.7)]"
                      : "text-slate-500",
                  )}
                />
                <div>
                  <p className="text-xs font-semibold text-white">
                    Strict Lockdown Mode
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Auto-fullscreen, screen wake lock, tab-switch strike
                    tracking &amp; continuous manual-stop alarm
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={strictMode}
                disabled={isRunning || hasActiveSession}
                onClick={() => setStrictMode((prev) => !prev)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50",
                  strictMode
                    ? "border-violet-400/50 bg-violet-500/20 text-violet-200 shadow-[0_0_16px_rgba(139,92,246,0.35)]"
                    : "border-white/[0.08] bg-white/[0.04] text-slate-400 hover:text-white",
                )}
              >
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    strictMode
                      ? "bg-violet-400 shadow-[0_0_8px_#a78bfa]"
                      : "bg-slate-500",
                  )}
                />
                <span>{strictMode ? "Enabled" : "Off"}</span>
              </button>
            </div>
          )}

          {/* Center Glowing Circular Ring + Countdown Clock */}
          <div className="glass-subcard relative my-6 overflow-hidden rounded-2xl px-6 py-8 text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.05] px-3.5 py-1 text-[11px] font-medium text-slate-300">
              <Sparkles className="h-3 w-3 text-violet-300" />
              <span>
                {isCustomMode
                  ? `Custom ${Math.round(plannedSeconds / 60)}m Study Session`
                  : activePreset.description}
              </span>
            </div>

            {/* Glowing SVG Circular Progress Ring */}
            <div className="relative mx-auto mt-6 flex h-[252px] w-[252px] items-center justify-center">
              <svg
                className="h-full w-full -rotate-90 transform"
                viewBox="0 0 252 252"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient
                    id="focusRingGradient"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="#22d3ee" />
                    <stop offset="50%" stopColor="#a855f7" />
                    <stop offset="100%" stopColor="#ec4899" />
                  </linearGradient>
                  <linearGradient
                    id="breakRingGradient"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="#34d399" />
                    <stop offset="100%" stopColor="#22d3ee" />
                  </linearGradient>
                </defs>

                {/* Background Track Ring */}
                <circle
                  cx="126"
                  cy="126"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="10"
                />

                {/* Active Glowing Progress Ring */}
                <circle
                  cx="126"
                  cy="126"
                  r={ringRadius}
                  fill="none"
                  stroke={
                    isBreakSession
                      ? "url(#breakRingGradient)"
                      : "url(#focusRingGradient)"
                  }
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  style={{
                    filter: isBreakSession
                      ? "drop-shadow(0 0 12px rgba(52,211,153,0.65))"
                      : "drop-shadow(0 0 14px rgba(168,85,247,0.75))",
                    transition: "stroke-dashoffset 0.35s ease",
                  }}
                />
              </svg>

              {/* Digital Clock Inside Ring */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <div
                  aria-live="off"
                  className="font-mono text-5xl font-bold tracking-tight text-white tabular-nums sm:text-[54px]"
                >
                  {formatSecondsMMSS(remainingSeconds)}
                </div>
                <span className="mt-1.5 font-mono text-[11px] font-medium text-violet-300/90">
                  {progressPercent}% elapsed
                </span>
              </div>
            </div>

            {sessionGoal.trim().length > 0 && (
              <p className="mt-3 text-xs text-slate-400">
                Goal:{" "}
                <span className="font-medium text-white">
                  {sessionGoal.trim()}
                </span>
              </p>
            )}

            {/* Glowing Timer Controls */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {!isRunning ? (
                <button
                  type="button"
                  disabled={isSavingSession || Boolean(pendingAlarm)}
                  onClick={handleStart}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-6 text-xs font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.58),inset_0_1px_1px_rgba(255,255,255,0.35)] transition-all hover:scale-[1.02] hover:shadow-[0_0_34px_rgba(167,139,250,0.8)] disabled:opacity-50 cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>
                    {remainingSeconds < plannedSeconds && remainingSeconds > 0
                      ? "Resume"
                      : strictMode && !isBreakSession
                        ? "Start Strict Focus"
                        : "Start Focus"}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePause}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-amber-300/45 bg-gradient-to-r from-amber-500/30 to-orange-500/25 px-6 text-xs font-semibold text-amber-200 shadow-[0_0_20px_rgba(245,158,11,0.3)] transition-all hover:bg-amber-500/35 cursor-pointer"
                >
                  <Pause className="h-4 w-4" />
                  <span>Pause</span>
                </button>
              )}

              <button
                type="button"
                disabled={isSavingSession || Boolean(pendingAlarm)}
                onClick={handleReset}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reset</span>
              </button>

              {!isBreakSession &&
                elapsedWholeMinutes >= 1 &&
                !lockdownActive && (
                  <button
                    type="button"
                    disabled={isSavingSession}
                    onClick={() => void handleAbortOrFinishLockdown()}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-emerald-400/45 bg-emerald-500/15 px-4 text-xs font-semibold text-emerald-200 shadow-[0_0_18px_rgba(52,211,153,0.3)] transition-all hover:bg-emerald-500/25 disabled:opacity-50 cursor-pointer"
                  >
                    {isSavingSession ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                        <span>Complete &amp; Log ({elapsedWholeMinutes}m)</span>
                      </>
                    )}
                  </button>
                )}
            </div>
          </div>

          {/* Subject & Session Goal Selectors */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="focus-subject"
                className="block text-xs font-medium text-slate-300"
              >
                Subject Tag
              </label>
              <select
                id="focus-subject"
                disabled={isBreakSession || isRunning || hasActiveSession}
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-50"
              >
                <option value="" className="bg-[#0d1324] text-white">
                  General Study (No Subject)
                </option>
                {subjects.map((subject) => (
                  <option
                    key={subject.id}
                    value={subject.id}
                    className="bg-[#0d1324] text-white"
                  >
                    {subject.name}
                    {subject.code ? ` (${subject.code})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="focus-goal"
                className="block text-xs font-medium text-slate-300"
              >
                Session Focus Note{" "}
                <span className="text-slate-500">(Optional)</span>
              </label>
              <input
                id="focus-goal"
                type="text"
                disabled={isRunning}
                value={sessionGoal}
                onChange={(e) => setSessionGoal(e.target.value)}
                placeholder="e.g. Solve 15 integration problems"
                className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-50"
              />
            </div>
          </div>

          {/* Mobile OS Pinning Tip */}
          <div className="glass-subcard mt-4 flex items-start gap-2.5 rounded-xl px-3.5 py-2.5 text-[11px] text-slate-400">
            <Smartphone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
            <p className="leading-relaxed">
              <span className="font-semibold text-white">
                Full Phone Lock Tip:
              </span>{" "}
              To block system notifications and phone Home/Back buttons during
              Strict Focus, enable{" "}
              <span className="text-slate-200">App Pinning</span> (Android
              Settings → Security) or{" "}
              <span className="text-slate-200">Guided Access</span> (iPhone).
            </p>
          </div>
        </section>

        {/* Right: Logged Sessions History */}
        <section className="glass-card flex flex-col rounded-2xl p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-white">
                Recent Study Sessions
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Persisted to your subject weekly targets
              </p>
            </div>
            <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-violet-200">
              {totalSessionsCount}
            </span>
          </div>

          {sessions.length === 0 ? (
            <div className="my-auto py-12 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-300/40 bg-violet-500/20 text-violet-200">
                <Timer className="h-5 w-5" />
              </div>
              <h3 className="mt-3.5 text-sm font-bold text-white">
                No focus sessions logged yet
              </h3>
              <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-slate-400">
                Complete a Pomodoro timer or log an offline study session to
                track your study consistency.
              </p>
            </div>
          ) : (
            <ul className="mt-3.5 max-h-[470px] space-y-2.5 overflow-y-auto pr-1">
              {sessions.map((session) => {
                const subject = session.subjectId
                  ? subjectById.get(session.subjectId)
                  : undefined;
                const dotGlow = subject
                  ? (DOT_GLOW_CLASSES[subject.color] ?? DOT_GLOW_CLASSES.violet)
                  : "bg-slate-400";
                const startedDate = new Date(session.startedAt);
                const formattedDate = startedDate.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                });
                const formattedTime = startedDate.toLocaleTimeString("en-US", {
                  hour: "2-digit",
                  minute: "2-digit",
                });

                return (
                  <li
                    key={session.id}
                    className="glass-subcard flex items-center justify-between gap-3 rounded-xl px-3.5 py-3 transition-all hover:border-violet-400/35"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "h-2.5 w-2.5 shrink-0 rounded-full",
                            dotGlow,
                          )}
                        />
                        <p className="truncate text-xs font-semibold text-white">
                          {subject?.name ?? "General Study"}
                        </p>
                      </div>

                      <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
                          <Clock className="h-3 w-3" />
                          {formatDurationMinutes(session.durationMinutes)}
                        </span>
                        <span>•</span>
                        <span>
                          {formattedDate} at {formattedTime}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDeletingSession(session)}
                      aria-label="Delete study session"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-slate-300 transition-all hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* FULL-VIEWPORT STRICT LOCKDOWN OVERLAY */}
      {lockdownActive && !pendingAlarm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Strict Focus Lockdown Active"
          className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#060913] px-6 py-8 text-white"
        >
          {/* Ambient Glowing Orbs in Lockdown Mode */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
          >
            <div className="absolute left-[18%] top-[15%] h-72 w-72 rounded-full bg-violet-600/25 blur-[120px]" />
            <div className="absolute right-[18%] bottom-[18%] h-72 w-72 rounded-full bg-cyan-500/20 blur-[120px]" />
          </div>

          {/* Top Lockdown Status Bar */}
          <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/45 bg-violet-500/15 px-4 py-1.5 text-xs font-semibold text-violet-200 shadow-[0_0_20px_rgba(139,92,246,0.35)] backdrop-blur-xl">
              <Lock className="h-3.5 w-3.5 text-violet-300" />
              <span>Strict Focus Lockdown Active</span>
            </div>

            <div className="flex items-center gap-2.5">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono text-xs font-semibold backdrop-blur-xl",
                  distractionStrikes === 0
                    ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                    : "border-rose-400/45 bg-rose-500/15 text-rose-300",
                )}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>
                  {distractionStrikes}{" "}
                  {distractionStrikes === 1 ? "Strike" : "Strikes"}
                </span>
              </span>

              {!isFullscreen && (
                <button
                  type="button"
                  onClick={() => void enterFullscreenSafe()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-xl hover:border-violet-400/50 hover:bg-violet-500/20 cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5 text-violet-300" />
                  <span>Re-enter Fullscreen</span>
                </button>
              )}
            </div>
          </div>

          {/* Center Giant Glowing Clock & Subject */}
          <div className="mx-auto my-auto w-full max-w-2xl text-center">
            {distractionWarning && (
              <div
                role="alert"
                className="mx-auto mb-6 flex max-w-lg items-center justify-between gap-3 rounded-2xl border border-rose-400/45 bg-rose-500/15 px-4 py-3 text-left text-xs text-rose-200 backdrop-blur-xl"
              >
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{distractionWarning}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDistractionWarning(null)}
                  className="shrink-0 text-[11px] font-semibold underline cursor-pointer"
                >
                  Got it
                </button>
              </div>
            )}

            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.05] px-4 py-1.5 text-xs font-semibold text-white backdrop-blur-xl">
              <span
                className={cn("h-2.5 w-2.5 rounded-full", activeSubjectDot)}
              />
              <span>{activeSubject?.name ?? "General Study"}</span>
            </div>

            <div className="mt-6 font-mono text-7xl font-bold tracking-tight text-white tabular-nums drop-shadow-[0_0_28px_rgba(167,139,250,0.45)] sm:text-8xl md:text-9xl">
              {formatSecondsMMSS(remainingSeconds)}
            </div>

            {sessionGoal.trim().length > 0 && (
              <p className="mt-4 text-sm text-slate-400">
                Current Goal:{" "}
                <span className="font-semibold text-white">
                  {sessionGoal.trim()}
                </span>
              </p>
            )}

            <div className="mx-auto mt-8 max-w-md">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08] p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-violet-500 to-fuchsia-500 shadow-[0_0_16px_rgba(168,85,247,0.85)] transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <p className="mt-2.5 font-mono text-xs text-slate-400">
                {progressPercent}% completed • Screen stays awake until 00:00
              </p>
            </div>
          </div>

          {/* Bottom 3-Second Hold-to-Quit Control (Pointer + Keyboard Accessible) */}
          <div className="mx-auto flex w-full max-w-md flex-col items-center gap-2">
            <button
              type="button"
              onPointerDown={startHoldToQuit}
              onPointerUp={cancelHoldToQuit}
              onPointerLeave={cancelHoldToQuit}
              onPointerCancel={cancelHoldToQuit}
              onKeyDown={(e) => {
                if ((e.key === " " || e.key === "Enter") && !e.repeat) {
                  e.preventDefault();
                  startHoldToQuit();
                }
              }}
              onKeyUp={(e) => {
                if (e.key === " " || e.key === "Enter") {
                  cancelHoldToQuit();
                }
              }}
              onBlur={cancelHoldToQuit}
              className="relative w-full overflow-hidden rounded-2xl border border-white/15 bg-white/[0.05] px-5 py-3.5 text-xs font-semibold text-slate-300 backdrop-blur-xl select-none transition-colors hover:border-rose-400/50 hover:text-white cursor-pointer"
            >
              <span
                className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-rose-500/35 to-pink-500/35 transition-all duration-75"
                style={{ width: `${holdProgress}%` }}
              />
              <span className="relative z-10">
                {holdProgress > 0
                  ? `Keep holding to unlock (${Math.ceil((100 - holdProgress) / 34)}s)...`
                  : elapsedWholeMinutes >= 1
                    ? `Hold 3s to End Early & Log (${elapsedWholeMinutes}m)`
                    : "Hold 3s to Unlock & Abort Session"}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* CONTINUOUS MANUAL-STOP ALARM OVERLAY */}
      {pendingAlarm && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Focus Session Alarm Ringing"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060913]/90 px-4 backdrop-blur-xl"
        >
          <div className="glass-card w-full max-w-md rounded-3xl border-violet-400/50 p-7 text-center shadow-[0_28px_70px_rgba(0,0,0,0.8),0_0_45px_rgba(139,92,246,0.35)]">
            <div className="mx-auto flex h-16 w-16 animate-bounce items-center justify-center rounded-2xl border border-violet-300/50 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-200 shadow-[0_0_28px_rgba(139,92,246,0.6)]">
              <BellRing className="h-8 w-8" />
            </div>

            <h2 className="mt-5 text-xl font-bold text-white">
              {pendingAlarm.isBreak
                ? "Break Time Over!"
                : "Focus Session Complete!"}
            </h2>

            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {pendingAlarm.isBreak
                ? `Your ${pendingAlarm.minutes}-minute rest break has finished. Stop the alarm to return to your study desk.`
                : `You completed ${pendingAlarm.minutes} minutes on ${
                    (pendingAlarm.subjectId
                      ? subjectById.get(pendingAlarm.subjectId)?.name
                      : undefined) ?? "General Study"
                  } with ${pendingAlarm.strikes} distraction ${
                    pendingAlarm.strikes === 1 ? "strike" : "strikes"
                  }.`}
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={isSavingSession}
                onClick={() => void handleStopAlarmAndSave()}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-5 text-xs font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.6)] transition-all hover:scale-[1.02] disabled:opacity-50 cursor-pointer"
              >
                {isSavingSession ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving Session...</span>
                  </>
                ) : pendingAlarm.isBreak ? (
                  "Stop Alarm & Continue"
                ) : (
                  `Stop Alarm & Save (${pendingAlarm.minutes}m)`
                )}
              </button>

              {!pendingAlarm.isBreak && (
                <button
                  type="button"
                  disabled={isSavingSession}
                  onClick={() => void handleDismissAlarmWithoutSaving()}
                  className="py-1.5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Stop alarm without logging
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Manual Log Modal */}
      <Modal
        open={manualModalOpen}
        onClose={() => {
          if (!isLoggingManual) setManualModalOpen(false);
        }}
        title="Log Study Session"
        description="Record an offline self-study session toward your subject goals."
      >
        {manualError && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs text-rose-200 backdrop-blur-md"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <p className="leading-relaxed">{manualError}</p>
          </div>
        )}

        <form onSubmit={handleManualLogSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="manual-subject"
              className="block text-xs font-medium text-slate-300"
            >
              Subject
            </label>
            <select
              id="manual-subject"
              disabled={isLoggingManual}
              value={manualSubjectId}
              onChange={(e) => setManualSubjectId(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
            >
              <option value="" className="bg-[#0d1324] text-white">
                General Study (No Subject)
              </option>
              {subjects.map((subject) => (
                <option
                  key={subject.id}
                  value={subject.id}
                  className="bg-[#0d1324] text-white"
                >
                  {subject.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="manual-minutes"
              className="block text-xs font-medium text-slate-300"
            >
              Duration (Minutes) <span className="text-rose-400">*</span>
            </label>
            <input
              id="manual-minutes"
              type="number"
              min={1}
              max={600}
              required
              disabled={isLoggingManual}
              value={manualMinutes}
              onChange={(e) => setManualMinutes(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 font-mono text-sm text-white backdrop-blur-md transition-all focus:border-violet-400/60 focus:bg-white/[0.07] focus:shadow-[0_0_18px_rgba(139,92,246,0.28)] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={isLoggingManual}
              onClick={() => setManualModalOpen(false)}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoggingManual}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_22px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all hover:scale-[1.02] hover:shadow-[0_0_28px_rgba(167,139,250,0.75)] disabled:opacity-60 cursor-pointer"
            >
              {isLoggingManual ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                "Save Session"
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm Timer Mode Switch When Paused With Active Progress */}
      <Modal
        open={Boolean(pendingModeSwitch)}
        onClose={() => {
          if (!isSavingSession) setPendingModeSwitch(null);
        }}
        title="Paused Focus Progress"
        description={`You already focused for ${elapsedWholeMinutes} minute${elapsedWholeMinutes === 1 ? "" : "s"} in this session.`}
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-slate-300">
            Switching timer duration now will reset the current session. Save
            your logged minutes first or discard and switch?
          </p>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={isSavingSession}
              onClick={() => setPendingModeSwitch(null)}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-xs font-medium text-slate-300 hover:bg-white/[0.08] hover:text-white cursor-pointer"
            >
              Keep Session
            </button>

            <button
              type="button"
              disabled={isSavingSession}
              onClick={() => {
                const target = pendingModeSwitch;
                setPendingModeSwitch(null);
                if (!target) return;
                if (target.kind === "preset") {
                  applyPresetImmediately(target.preset);
                } else {
                  applyCustomMinutesImmediately(target.minutes);
                }
              }}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
            >
              Discard &amp; Switch
            </button>

            {!isBreakSession && elapsedWholeMinutes >= 1 && (
              <button
                type="button"
                disabled={isSavingSession}
                onClick={async () => {
                  const target = pendingModeSwitch;
                  setPendingModeSwitch(null);
                  await handleAbortOrFinishLockdown();
                  if (!target) return;
                  if (target.kind === "preset") {
                    applyPresetImmediately(target.preset);
                  } else {
                    applyCustomMinutesImmediately(target.minutes);
                  }
                }}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/20 px-3.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
              >
                {isSavingSession ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  `Log ${elapsedWholeMinutes}m & Switch`
                )}
              </button>
            )}
          </div>
        </div>
      </Modal>

      {/* Delete Session Confirmation Modal */}
      <Modal
        open={Boolean(deletingSession)}
        onClose={() => {
          if (!isDeleting) setDeletingSession(null);
        }}
        title="Delete Study Session"
        description="This permanently removes the logged time from your stats."
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-slate-300">
            Remove this{" "}
            <span className="font-semibold text-white">
              {deletingSession ? `${deletingSession.durationMinutes} min` : ""}
            </span>{" "}
            study session?
          </p>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setDeletingSession(null)}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-rose-400/45 bg-gradient-to-r from-rose-600 to-pink-600 px-4 text-xs font-semibold text-white shadow-[0_0_20px_rgba(244,63,94,0.45)] transition-all hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 cursor-pointer"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Deleting...</span>
                </>
              ) : (
                "Delete Session"
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
