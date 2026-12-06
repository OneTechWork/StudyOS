"use client";

import * as React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import type { DailyStudyMetric } from "@/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface WeeklyHoursChartProps {
  data: DailyStudyMetric[];
  dailyTarget?: number;
}

export function WeeklyHoursChart({
  data,
  dailyTarget = 5,
}: WeeklyHoursChartProps) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const totalHours = data.reduce((sum, item) => sum + item.hours, 0);

  return (
    <Card className="flex flex-col justify-between">
      <CardHeader>
        <div>
          <CardTitle>Weekly Study Hours</CardTitle>
          <CardDescription>
            Daily logged hours vs. {dailyTarget}h daily goal (Mon–Sun)
          </CardDescription>
        </div>
        <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-3 py-1 font-mono text-xs font-semibold text-violet-200 tabular-nums">
          {totalHours.toFixed(1)}h total
        </span>
      </CardHeader>

      <CardContent>
        <div className="h-72 w-full">
          {!mounted ? (
            <div className="flex h-full w-full items-center justify-center rounded-2xl bg-white/[0.04] text-xs text-slate-400">
              Loading chart...
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                margin={{ top: 12, right: 12, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="weeklyHoursBarGrad"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#22d3ee" />
                    <stop offset="50%" stopColor="#a855f7" />
                    <stop offset="100%" stopColor="#7c3aed" />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="day"
                  stroke="#94a3b8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#64748b"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  unit="h"
                  domain={[0, 7]}
                />
                <Tooltip
                  cursor={{ fill: "rgba(139, 92, 246, 0.1)" }}
                  contentStyle={{
                    backgroundColor: "rgba(12, 18, 34, 0.92)",
                    borderColor: "rgba(167, 139, 250, 0.4)",
                    borderRadius: "12px",
                    fontSize: "12px",
                    color: "#f8fafc",
                  }}
                  itemStyle={{ color: "#f8fafc" }}
                  labelStyle={{
                    color: "#94a3b8",
                    marginBottom: "4px",
                    fontWeight: 600,
                  }}
                />
                <ReferenceLine
                  y={dailyTarget}
                  stroke="#38bdf8"
                  strokeDasharray="4 4"
                  strokeOpacity={0.65}
                />
                <Bar
                  dataKey="hours"
                  name="Study Hours"
                  fill="url(#weeklyHoursBarGrad)"
                  radius={[8, 8, 2, 2]}
                  maxBarSize={38}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3 text-xs text-slate-300">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-cyan-400 to-purple-500 shadow-[0_0_8px_#a855f7]" />
              <span>Logged Hours</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 border-t border-dashed border-cyan-400/75" />
              <span>Daily Target ({dailyTarget}h)</span>
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            Live PostgreSQL dataset
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
