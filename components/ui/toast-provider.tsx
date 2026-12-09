"use client";

import * as React from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastVariant = "success" | "error";

interface ToastItem {
  id: string;
  type: ToastVariant;
  message: string;
  closing: boolean;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastVariant) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

const AUTO_DISMISS_MS = 4000;
const EXIT_ANIMATION_MS = 260;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);
  const timersRef = React.useRef<Record<string, ReturnType<typeof setTimeout>>>(
    {},
  );

  const dismissToast = React.useCallback((id: string) => {
    const existingTimer = timersRef.current[id];
    if (existingTimer) {
      clearTimeout(existingTimer);
      delete timersRef.current[id];
    }

    const exitTimerKey = `${id}:exit`;
    const existingExitTimer = timersRef.current[exitTimerKey];
    if (existingExitTimer) {
      clearTimeout(existingExitTimer);
      delete timersRef.current[exitTimerKey];
    }

    setToasts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, closing: true } : item)),
    );

    timersRef.current[exitTimerKey] = setTimeout(() => {
      delete timersRef.current[exitTimerKey];
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, EXIT_ANIMATION_MS);
  }, []);

  const showToast = React.useCallback(
    (message: string, type: ToastVariant = "success") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      setToasts((prev) => [
        ...prev.slice(-2),
        { id, type, message, closing: false },
      ]);

      timersRef.current[id] = setTimeout(() => {
        dismissToast(id);
      }, AUTO_DISMISS_MS);
    },
    [dismissToast],
  );

  React.useEffect(() => {
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach((t) => clearTimeout(t));
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {/* Floating Frosted Glass Toast Viewport */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:items-end sm:px-0"
      >
        {toasts.map((toast) => {
          const isError = toast.type === "error";
          return (
            <div
              key={toast.id}
              role={isError ? "alert" : "status"}
              className={cn(
                "pointer-events-auto relative w-full max-w-sm overflow-hidden rounded-2xl border px-3.5 py-2.5 backdrop-blur-2xl transition-all duration-300 ease-out",
                toast.closing
                  ? "translate-y-4 scale-95 opacity-0"
                  : "translate-y-0 scale-100 opacity-100 animate-[toast-slide-up_0.28s_cubic-bezier(0.22,1,0.36,1)_forwards]",
                isError
                  ? "border-rose-400/45 bg-[#190c18]/88 text-rose-100 shadow-[0_16px_38px_rgba(0,0,0,0.65),0_0_24px_rgba(244,63,94,0.28),inset_0_1px_0_rgba(255,255,255,0.14)]"
                  : "border-violet-400/45 bg-[#0e152c]/88 text-white shadow-[0_16px_38px_rgba(0,0,0,0.65),0_0_26px_rgba(139,92,246,0.32),inset_0_1px_0_rgba(255,255,255,0.16)]",
              )}
            >
              <div className="flex items-center gap-2.5">
                {isError ? (
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 drop-shadow-[0_0_6px_rgba(244,63,94,0.7)]" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 drop-shadow-[0_0_6px_rgba(52,211,153,0.75)]" />
                )}

                <p className="min-w-0 flex-1 line-clamp-2 break-words text-xs font-medium leading-snug">
                  {toast.message}
                </p>

                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.05] text-slate-300 transition-colors hover:bg-white/[0.12] hover:text-white cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>

              {/* 4-Second Auto-Dismiss Countdown Line */}
              <div className="absolute inset-x-0 bottom-0 h-[2px] bg-white/[0.06]">
                <div
                  className={cn(
                    "h-full origin-left animate-[toast-progress_4s_linear_forwards]",
                    isError
                      ? "bg-gradient-to-r from-rose-500 to-pink-400"
                      : "bg-gradient-to-r from-cyan-400 via-violet-500 to-fuchsia-500",
                  )}
                />
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
