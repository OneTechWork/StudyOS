import * as React from "react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#050812] px-4 py-6 text-white sm:px-6 sm:py-8">
      {/* StudyOS Ambient Glow Orbs & Subtle Grid Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        {/* Top-Left Violet Glow */}
        <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-violet-600/25 blur-[120px] sm:h-96 sm:w-96" />
        {/* Bottom-Right Cyan Glow */}
        <div className="absolute -bottom-28 -right-24 h-80 w-80 rounded-full bg-cyan-500/20 blur-[125px] sm:h-96 sm:w-96" />
        {/* Center Fuchsia/Purple Soft Aura */}
        <div className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-purple-600/15 blur-[130px]" />
        {/* Subtle Glass Grid Overlay */}
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />
      </div>

      {/* Top Spacer */}
      <div aria-hidden="true" className="h-1" />

      {/* Centered Auth Card */}
      <main className="mx-auto my-auto flex w-full max-w-4xl justify-center">
        {children}
      </main>

      {/* Copyright Footer */}
      <footer className="mx-auto mt-6 w-full max-w-4xl text-center text-[11px] font-medium tracking-wide text-slate-400/90">
        StudyOS Academic Workspace • ©️ copyright by One Tech Work
      </footer>
    </div>
  );
}
