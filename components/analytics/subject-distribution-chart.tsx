"use client";

import * as React from "react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import type { Subject, SubjectColor } from "@/types";
import { SUBJECT_COLOR_MAP, cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface SubjectDistributionChartProps {
  subjects: Subject[];
}

const DOT_GLOW_CLASSES: Record<SubjectColor, string> = {
  violet: "bg-violet-400 shadow-[0_0_8px_#a78bfa]",
  blue: "bg-sky-400 shadow-[0_0_8px_#38bdf8]",
  emerald: "bg-emerald-400 shadow-[0_0_8px_#34d399]",
  amber: "bg-amber-400 shadow-[0_0_8px_#fbbf24]",
  rose: "bg-pink-400 shadow-[0_0_8px_#f472b6]",
  cyan: "bg-cyan-400 shadow-[0_0_8px_#22d3ee]",
};

interface DistributionSlice {
  id: string;
  name: string;
  code: string;
  hours: number;
  hex: string;
  dotGlow: string;
  sharePercent: number;
}

export function SubjectDistributionChart({
  subjects,
}: SubjectDistributionChartProps) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const totalHours = subjects.reduce(
    (sum, sub) => sum + sub.completedHoursThisWeek,
    0,
  );

  const slices: DistributionSlice[] = subjects.map((sub) => {
    const colorStyle = SUBJECT_COLOR_MAP[sub.color];
    const sharePercent =
      totalHours > 0
        ? Math.round((sub.completedHoursThisWeek / totalHours) * 100)
        : 0;

    return {
      id: sub.id,
      name: sub.name,
      code: sub.code,
      hours: sub.completedHoursThisWeek,
      hex: colorStyle.hex,
      dotGlow: DOT_GLOW_CLASSES[sub.color] ?? DOT_GLOW_CLASSES.violet,
      sharePercent,
    };
  });

  return (
    <Card className="flex flex-col justify-between">
      <CardHeader>
        <div>
          <CardTitle>Subject-Wise Distribution</CardTitle>
          <CardDescription>
            Share of weekly study hours by subject
          </CardDescription>
        </div>
        <span className="rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
          Live
        </span>
      </CardHeader>

      <CardContent>
        <div className="relative h-52 w-full">
          {!mounted ? (
            <div className="flex h-full w-full items-center justify-center rounded-2xl bg-white/[0.04] text-xs text-slate-400">
              Loading chart...
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={slices}
                    dataKey="hours"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={80}
                    paddingAngle={4}
                    cornerRadius={8}
                    stroke="none"
                  >
                    {slices.map((entry) => (
                      <Cell key={entry.id} fill={entry.hex} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(12, 18, 34, 0.92)",
                      borderColor: "rgba(167, 139, 250, 0.4)",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "#f8fafc",
                    }}
                    itemStyle={{ color: "#f8fafc" }}
                  />
                </PieChart>
              </ResponsiveContainer>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-xl font-bold tracking-tight text-white tabular-nums">
                  {totalHours.toFixed(1)}h
                </span>
                <span className="text-[10px] font-medium text-slate-400">
                  total
                </span>
              </div>
            </>
          )}
        </div>

        {/* Structured Subject Breakdown List */}
        <div className="mt-3 divide-y divide-white/[0.07] border-t border-white/[0.08]">
          {slices.map((slice) => (
            <div
              key={slice.id}
              className="flex items-center justify-between py-2.5 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={cn("h-2 w-2 shrink-0 rounded-full", slice.dotGlow)}
                  aria-hidden="true"
                />
                <span className="truncate font-semibold text-white">
                  {slice.name}
                </span>
              </div>

              <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                <span className="text-slate-300">{slice.hours}h</span>
                <span className="w-9 text-right text-slate-400">
                  {slice.sharePercent}%
                </span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
