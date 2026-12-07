import * as React from "react";
import type { Metadata } from "next";
import { SlidingAuthCard } from "@/components/auth/sliding-auth-card";

export const metadata: Metadata = {
  title: "Create Account — StudyOS",
  description: "Create your personal StudyOS student workspace.",
};

function AuthGlassSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading StudyOS"
      className="mx-auto w-full max-w-[390px] rounded-[28px] bg-gradient-to-b from-violet-400/40 via-purple-500/20 to-white/10 p-[1.5px] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85),0_0_42px_-10px_rgba(139,92,246,0.35)] md:max-w-[780px] md:rounded-[24px]"
    >
      <div className="flex h-[430px] w-full items-center justify-center rounded-[26.5px] bg-[#0a0e1d]/90 backdrop-blur-2xl md:h-[520px] md:rounded-[22.5px]">
        <div className="relative flex h-11 w-11 items-center justify-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-violet-500/20" />
          <span className="h-9 w-9 animate-spin rounded-full border-2 border-violet-400/25 border-t-violet-400" />
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <React.Suspense fallback={<AuthGlassSkeleton />}>
      <SlidingAuthCard initialMode="register" />
    </React.Suspense>
  );
}
