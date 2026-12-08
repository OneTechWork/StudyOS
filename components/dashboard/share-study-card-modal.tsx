"use client";

import * as React from "react";
import { Download, Share2, Sparkles, Check } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast-provider";
import type { WorkspaceAnalyticsData } from "@/lib/queries/analytics";

export interface ShareStudyCardModalProps {
  open: boolean;
  onClose: () => void;
  data: WorkspaceAnalyticsData;
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function ShareStudyCardModal({
  open,
  onClose,
  data,
}: ShareStudyCardModalProps) {
  const { showToast } = useToast();
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [downloaded, setDownloaded] = React.useState(false);

  const topSubject = React.useMemo(() => {
    const sorted = [...data.subjectBreakdown].sort(
      (a, b) => b.loggedMinutesThisWeek - a.loggedMinutesThisWeek,
    );
    return sorted[0]?.name ?? "Deep Focus";
  }, [data.subjectBreakdown]);

  const renderCardCanvas = React.useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;

    // 1. Deep Midnight Blue Base
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, "#050a18");
    bgGrad.addColorStop(0.5, "#081026");
    bgGrad.addColorStop(1, "#050a18");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Aurora Glow Orbs
    const drawOrb = (cx: number, cy: number, radius: number, color: string) => {
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      grad.addColorStop(0, color);
      grad.addColorStop(1, "rgba(5, 10, 24, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    };

    drawOrb(180, 140, 480, "rgba(34, 211, 238, 0.22)");
    drawOrb(920, 220, 520, "rgba(139, 92, 246, 0.30)");
    drawOrb(540, 720, 540, "rgba(99, 102, 241, 0.18)");
    drawOrb(860, 1180, 460, "rgba(217, 70, 239, 0.22)");

    // 3. Outer Frosted Glass Frame
    const pad = 64;
    const cardW = W - pad * 2;
    const cardH = H - pad * 2;
    drawRoundedRect(ctx, pad, pad, cardW, cardH, 48);

    const glassFill = ctx.createLinearGradient(pad, pad, W - pad, H - pad);
    glassFill.addColorStop(0, "rgba(255, 255, 255, 0.08)");
    glassFill.addColorStop(0.5, "rgba(13, 22, 48, 0.65)");
    glassFill.addColorStop(1, "rgba(255, 255, 255, 0.04)");
    ctx.fillStyle = glassFill;
    ctx.fill();

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "rgba(167, 139, 250, 0.38)";
    ctx.stroke();

    // 4. Header Brand Pill + Date
    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 38px system-ui, -apple-system, sans-serif";
    ctx.fillText("StudyOS", pad + 56, pad + 96);

    const todayStr = new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 26px system-ui, -apple-system, sans-serif";
    const dateWidth = ctx.measureText(todayStr).width;
    ctx.fillText(todayStr, W - pad - 56 - dateWidth, pad + 94);

    // 5. Student Name & Subtitle (clamped maxWidth to prevent canvas edge overflow)
    ctx.fillStyle = "#a78bfa";
    ctx.font = "600 26px system-ui, -apple-system, sans-serif";
    ctx.fillText("DAILY STUDY PROOF-OF-WORK", pad + 56, pad + 185);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 58px system-ui, -apple-system, sans-serif";
    ctx.fillText(data.studentName, pad + 56, pad + 255, cardW - 112);

    if (data.className) {
      ctx.fillStyle = "#94a3b8";
      ctx.font = "500 28px system-ui, -apple-system, sans-serif";
      ctx.fillText(data.className, pad + 56, pad + 302, cardW - 112);
    }

    // 6. Hero Streak Banner Box
    const heroY = pad + 355;
    const heroH = 230;
    drawRoundedRect(ctx, pad + 56, heroY, cardW - 112, heroH, 34);
    const heroGrad = ctx.createLinearGradient(
      pad + 56,
      heroY,
      W - pad - 56,
      heroY + heroH,
    );
    heroGrad.addColorStop(0, "rgba(139, 92, 246, 0.35)");
    heroGrad.addColorStop(0.5, "rgba(168, 85, 247, 0.22)");
    heroGrad.addColorStop(1, "rgba(34, 211, 238, 0.25)");
    ctx.fillStyle = heroGrad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(167, 139, 250, 0.5)";
    ctx.stroke();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "600 26px system-ui, -apple-system, sans-serif";
    ctx.fillText("ACTIVE STUDY STREAK", pad + 96, heroY + 66);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 96px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `${data.studyStreakDays} ${data.studyStreakDays === 1 ? "DAY" : "DAYS"}`,
      pad + 96,
      heroY + 172,
      cardW - 192,
    );

    ctx.fillStyle = "#34d399";
    ctx.font = "700 26px system-ui, -apple-system, sans-serif";
    const bestLabel = `Best: ${data.bestStreakDays}d`;
    const bestW = ctx.measureText(bestLabel).width;
    ctx.fillText(bestLabel, W - pad - 96 - bestW, heroY + 66);

    // 7. 3 KPI Sub-Cards Row
    const gridY = heroY + heroH + 36;
    const gap = 24;
    const boxW = (cardW - 112 - gap * 2) / 3;
    const boxH = 195;

    const kpis = [
      {
        label: "FOCUSED TODAY",
        value: formatDuration(data.focusedTodayMinutes),
        accent: "#22d3ee",
      },
      {
        label: "THIS WEEK",
        value: formatDuration(data.focusedWeekMinutes),
        accent: "#c084fc",
      },
      {
        label: "TOP SUBJECT",
        value:
          topSubject.length > 10 ? `${topSubject.slice(0, 9)}…` : topSubject,
        accent: "#34d399",
      },
    ];

    kpis.forEach((kpi, idx) => {
      const bx = pad + 56 + idx * (boxW + gap);
      drawRoundedRect(ctx, bx, gridY, boxW, boxH, 28);
      ctx.fillStyle = "rgba(255, 255, 255, 0.055)";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
      ctx.stroke();

      ctx.fillStyle = "#94a3b8";
      ctx.font = "600 21px system-ui, -apple-system, sans-serif";
      ctx.fillText(kpi.label, bx + 28, gridY + 58, boxW - 56);

      ctx.fillStyle = kpi.accent;
      ctx.font = "800 44px system-ui, -apple-system, sans-serif";
      ctx.fillText(kpi.value, bx + 28, gridY + 134, boxW - 56);
    });

    // 8. 28-Day Visual Consistency Strip
    const heatY = gridY + boxH + 40;
    const heatH = 225;
    drawRoundedRect(ctx, pad + 56, heatY, cardW - 112, heatH, 30);
    ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.stroke();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 24px system-ui, -apple-system, sans-serif";
    ctx.fillText("LAST 28 DAYS CONSISTENCY", pad + 92, heatY + 54);

    const trailing28 = data.last90Days.slice(-28);
    const cols = 14;
    const cellGap = 12;
    const innerW = cardW - 184;
    const cellSize = (innerW - cellGap * (cols - 1)) / cols;

    trailing28.forEach((day, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const cx = pad + 92 + col * (cellSize + cellGap);
      const cy = heatY + 82 + row * (cellSize + cellGap);

      drawRoundedRect(ctx, cx, cy, cellSize, cellSize, 10);
      if (day.minutes === 0) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
      } else if (day.minutes < 45) {
        ctx.fillStyle = "rgba(139, 92, 246, 0.45)";
      } else if (day.minutes < 120) {
        ctx.fillStyle = "rgba(168, 85, 247, 0.78)";
      } else {
        ctx.fillStyle = "#22d3ee";
      }
      ctx.fill();
    });

    // 9. Footer Callout
    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 24px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      "Built for deep focus & consistency • studyos",
      pad + 56,
      H - pad - 48,
    );
  }, [data, topSubject]);

  React.useEffect(() => {
    if (!open) return;
    setDownloaded(false);
    const frame = requestAnimationFrame(() => {
      renderCardCanvas();
    });
    return () => cancelAnimationFrame(frame);
  }, [open, renderCardCanvas]);

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const link = document.createElement("a");
    link.download = `studyos-streak-${data.studyStreakDays}d.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();

    setDownloaded(true);
    showToast("Study Proof Card downloaded! Ready to share.", "success");
  };

  const handleNativeShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const shareText = `🔥 ${data.studyStreakDays}-Day Study Streak on StudyOS! Focused ${formatDuration(data.focusedTodayMinutes)} today (${formatDuration(data.focusedWeekMinutes)} this week).`;

    try {
      if (navigator.share) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/png"),
        );
        if (blob) {
          const file = new File([blob], "studyos-progress.png", {
            type: "image/png",
          });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: "My StudyOS Progress",
              text: shareText,
              files: [file],
            });
            return;
          }
        }
        await navigator.share({
          title: "My StudyOS Progress",
          text: shareText,
        });
        return;
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        // User intentionally dismissed the OS share sheet — don't force a download
        return;
      }
    }

    handleDownloadPng();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Share Study Proof Card"
      description="Download or post your live streak & focus stats to Instagram Story or WhatsApp Status."
    >
      <div className="space-y-4">
        {/* Live Canvas Preview */}
        <div className="mx-auto overflow-hidden rounded-2xl border border-violet-400/35 bg-[#050a18] p-2 shadow-[0_18px_40px_rgba(0,0,0,0.65)]">
          <canvas
            ref={canvasRef}
            className="mx-auto block h-auto max-h-[360px] w-auto rounded-xl"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-white/[0.08] pt-3.5">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.06] px-4 text-xs font-semibold text-white transition-all hover:border-violet-400/50 hover:bg-violet-500/20 cursor-pointer"
          >
            {downloaded ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                <span>Saved PNG</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4 text-cyan-300" />
                <span>Download PNG</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 text-xs font-semibold text-white shadow-[0_0_22px_rgba(139,92,246,0.55)] transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Share2 className="h-4 w-4" />
            <span>Share Card</span>
            <Sparkles className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </Modal>
  );
}
