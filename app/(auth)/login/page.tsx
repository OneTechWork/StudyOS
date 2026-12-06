import * as React from "react";
import { SlidingAuthCard } from "@/components/auth/sliding-auth-card";

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <div className="w-full max-w-[780px] rounded-2xl border border-border bg-surface p-10 text-center text-xs text-secondary">
          Loading StudyOS sign-in...
        </div>
      }
    >
      <SlidingAuthCard initialMode="login" />
    </React.Suspense>
  );
}
