import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { SubjectColor } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface SubjectColorStyle {
  label: string;
  dot: string;
  badge: string;
  bar: string;
  hex: string;
}

export const SUBJECT_COLOR_MAP: Record<SubjectColor, SubjectColorStyle> = {
  violet: {
    label: "Violet",
    dot: "bg-violet-500",
    badge: "bg-violet-500/10 text-violet-300 border-violet-500/25",
    bar: "bg-violet-500",
    hex: "#8b5cf6",
  },
  blue: {
    label: "Blue",
    dot: "bg-blue-500",
    badge: "bg-blue-500/10 text-blue-300 border-blue-500/25",
    bar: "bg-blue-500",
    hex: "#3b82f6",
  },
  emerald: {
    label: "Emerald",
    dot: "bg-emerald-500",
    badge: "bg-emerald-500/10 text-emerald-300 border-emerald-500/25",
    bar: "bg-emerald-500",
    hex: "#10b981",
  },
  amber: {
    label: "Amber",
    dot: "bg-amber-500",
    badge: "bg-amber-500/10 text-amber-300 border-amber-500/25",
    bar: "bg-amber-500",
    hex: "#f59e0b",
  },
  rose: {
    label: "Rose",
    dot: "bg-rose-500",
    badge: "bg-rose-500/10 text-rose-300 border-rose-500/25",
    bar: "bg-rose-500",
    hex: "#f43f5e",
  },
  cyan: {
    label: "Cyan",
    dot: "bg-cyan-500",
    badge: "bg-cyan-500/10 text-cyan-300 border-cyan-500/25",
    bar: "bg-cyan-500",
    hex: "#06b6d4",
  },
};

export function formatShortDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return isoDate;
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function getDaysRemaining(isoDate: string): number {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return 0;

  const target = new Date(year, month - 1, day);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const diffMs = target.getTime() - today.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}
