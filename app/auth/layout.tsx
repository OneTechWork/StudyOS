import * as React from "react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-canvas px-4 py-8 text-primary sm:px-6">
      {/* Top Spacer */}
      <div aria-hidden="true" />

      {/* Centered Auth Card */}
      <main className="mx-auto my-auto flex w-full max-w-4xl justify-center">
        {children}
      </main>

      {/* Updated Copyright Footer */}
      <footer className="mx-auto w-full max-w-4xl text-center text-xs text-muted">
        StudyOS Academic Workspace • ©️ copyright by One Tech Work
      </footer>
    </div>
  );
}
