"use client";

import * as React from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import type { SubjectColor } from "@/types";

export interface WavePoint {
  name: string;
  loggedHours: number;
  targetHours: number;
}

export interface DonutSegment {
  name: string;
  value: number;
  percent: number;
  colorHex: string;
}

const HEX_BY_COLOR: Record<SubjectColor, string> = {
  violet: "#a855f7",
  blue: "#38bdf8",
  emerald: "#34d399",
  amber: "#fbbf24",
  rose: "#f472b6",
  cyan: "#22d3ee",
};

export function getSubjectHexColor(color: SubjectColor): string {
  return HEX_BY_COLOR[color] ?? "#a855f7";
}

interface CustomWaveTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
  }>;
  label?: string;
}

function CustomWaveTooltip({ active, payload, label }: CustomWaveTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl border border-violet-400/35 bg-[#0c1222]/90 px-3.5 py-2.5 shadow-[0_14px_32px_rgba(0,0,0,0.65),0_0_20px_rgba(139,92,246,0.25)] backdrop-blur-xl">
      <p className="text-[11px] font-semibold text-white">{label}</p>
      <div className="mt-1.5 space-y-1 text-[11px]">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || "#a855f7" }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-white">
              {entry.value}h
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StudyWaveChart({ data }: { data: WavePoint[] }) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="h-[230px] w-full animate-pulse rounded-2xl bg-white/[0.04]" />
    );
  }

  return (
    <div className="h-[230px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 14, right: 12, left: -22, bottom: 0 }}
        >
          <defs>
            <linearGradient id="studyosWaveStroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="50%" stopColor="#a855f7" />
              <stop offset="100%" stopColor="#ec4899" />
            </linearGradient>

            <linearGradient id="studyosWaveFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.36} />
              <stop offset="55%" stopColor="#22d3ee" stopOpacity={0.12} />
              <stop offset="100%" stopColor="#060913" stopOpacity={0.0} />
            </linearGradient>

            <linearGradient id="studyosTargetFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.14} />
              <stop offset="100%" stopColor="#060913" stopOpacity={0.0} />
            </linearGradient>
          </defs>

          <CartesianGrid
            stroke="rgba(255,255,255,0.06)"
            strokeDasharray="3 3"
            vertical={false}
          />

          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#94a3b8", fontSize: 11 }}
            dy={8}
          />

          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#64748b", fontSize: 11 }}
          />

          <Tooltip
            content={<CustomWaveTooltip />}
            cursor={{
              stroke: "rgba(167, 139, 250, 0.4)",
              strokeWidth: 1,
              strokeDasharray: "4 4",
            }}
          />

          <Area
            type="monotone"
            name="Target"
            dataKey="targetHours"
            stroke="rgba(56, 189, 248, 0.5)"
            strokeWidth={2}
            strokeDasharray="4 4"
            fill="url(#studyosTargetFill)"
            animationDuration={1200}
          />

          <Area
            type="monotone"
            name="Logged"
            dataKey="loggedHours"
            stroke="url(#studyosWaveStroke)"
            strokeWidth={3.2}
            fill="url(#studyosWaveFill)"
            activeDot={{
              r: 6,
              fill: "#ffffff",
              stroke: "#a855f7",
              strokeWidth: 3,
            }}
            animationDuration={1400}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SubjectMixDonut({
  segments,
  centerValue,
  centerLabel,
}: {
  segments: DonutSegment[];
  centerValue: string;
  centerLabel: string;
}) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="mx-auto h-[175px] w-[175px] animate-pulse rounded-full bg-white/[0.04]" />
    );
  }

  return (
    <div className="relative mx-auto h-[175px] w-[175px]">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={segments}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={56}
            outerRadius={76}
            paddingAngle={segments.length > 1 ? 5 : 0}
            cornerRadius={8}
            stroke="none"
            animationDuration={1200}
          >
            {segments.map((entry, idx) => (
              <Cell key={`cell-${idx}`} fill={entry.colorHex} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono text-xl font-bold tracking-tight text-white tabular-nums">
          {centerValue}
        </span>
        <span className="mt-0.5 text-[10px] font-medium text-slate-400">
          {centerLabel}
        </span>
      </div>
    </div>
  );
}
