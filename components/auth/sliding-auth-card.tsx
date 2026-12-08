"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  Sparkles,
  Timer,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import "./auth-curtain.css";

export interface SlidingAuthCardProps {
  initialMode: "login" | "register";
}

export function SlidingAuthCard({ initialMode }: SlidingAuthCardProps) {
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get("redirectTo");
  const callbackError = searchParams.get("error");

  const safeRedirect =
    redirectParam &&
    redirectParam.startsWith("/") &&
    !redirectParam.startsWith("//")
      ? redirectParam
      : "/dashboard";

  const [isRegister, setIsRegister] = React.useState(
    initialMode === "register",
  );
  const [showMobilePassword, setShowMobilePassword] = React.useState(false);

  const loginBoxRef = React.useRef<HTMLElement>(null);
  const registerBoxRef = React.useRef<HTMLElement>(null);

  React.useEffect(() => {
    if (loginBoxRef.current) {
      loginBoxRef.current.inert = isRegister;
    }
    if (registerBoxRef.current) {
      registerBoxRef.current.inert = !isRegister;
    }
  }, [isRegister]);

  // Sign In State
  const [loginEmail, setLoginEmail] = React.useState("");
  const [loginPassword, setLoginPassword] = React.useState("");
  const [loginError, setLoginError] = React.useState<string | null>(
    callbackError === "auth_callback_failed"
      ? "Verification link expired or invalid. Please sign in or create an account."
      : null,
  );
  const [isLoggingIn, setIsLoggingIn] = React.useState(false);

  // Register State
  const [fullName, setFullName] = React.useState("");
  const [className, setClassName] = React.useState("");
  const [regEmail, setRegEmail] = React.useState("");
  const [regPassword, setRegPassword] = React.useState("");
  const [regError, setRegError] = React.useState<string | null>(null);
  const [isRegistering, setIsRegistering] = React.useState(false);

  // OTP Verification State
  const [pendingEmail, setPendingEmail] = React.useState<string | null>(null);
  const [otpCode, setOtpCode] = React.useState("");
  const [otpInfo, setOtpInfo] = React.useState<string | null>(null);
  const [isVerifyingOtp, setIsVerifyingOtp] = React.useState(false);
  const [isResendingOtp, setIsResendingOtp] = React.useState(false);

  const setAuthMode = (nextIsRegister: boolean) => {
    setIsRegister(nextIsRegister);
    setLoginError(null);
    setRegError(null);
    setShowMobilePassword(false);
    if (typeof window !== "undefined") {
      const targetPath = nextIsRegister ? "/register" : "/login";
      window.history.replaceState(null, "", `${targetPath}${window.location.search}`);
    }
  };

  const handleLoginSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLoggingIn) return;

    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail || !loginPassword) {
      setLoginError("Please enter both your email and password.");
      return;
    }

    setLoginError(null);
    setIsLoggingIn(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password: loginPassword,
      });

      if (error) {
        if (error.message.toLowerCase().includes("email not confirmed")) {
          setLoginError(
            "Email not verified yet. Please verify using your OTP code first.",
          );
        } else if (
          error.message.toLowerCase().includes("invalid login credentials")
        ) {
          setLoginError("Incorrect email or password. Please try again.");
        } else {
          setLoginError(error.message);
        }
        setIsLoggingIn(false);
        return;
      }

      window.location.assign(safeRedirect);
    } catch {
      setLoginError("Network error while signing in. Please try again.");
      setIsLoggingIn(false);
    }
  };

  const handleRegisterSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (isRegistering) return;

    const trimmedName = fullName.trim();
    const trimmedEmail = regEmail.trim().toLowerCase();
    const trimmedClass = className.trim();

    if (trimmedName.length < 2) {
      setRegError("Enter your full name (at least 2 characters).");
      return;
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setRegError("Please enter a valid email address.");
      return;
    }

    if (regPassword.length < 8) {
      setRegError("Password must be at least 8 characters long.");
      return;
    }

    setRegError(null);
    setOtpInfo(null);
    setIsRegistering(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password: regPassword,
        options: {
          emailRedirectTo:
            typeof window !== "undefined"
              ? `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeRedirect)}`
              : undefined,
          data: {
            full_name: trimmedName,
            class_name: trimmedClass || null,
          },
        },
      });

      if (error) {
        if (error.message.toLowerCase().includes("already registered")) {
          setRegError("Account already exists. Please switch to Sign In.");
        } else {
          setRegError(error.message);
        }
        setIsRegistering(false);
        return;
      }

      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        setRegError("Account already exists. Please switch to Sign In.");
        setIsRegistering(false);
        return;
      }

      if (!data.session) {
        setPendingEmail(trimmedEmail);
        setIsRegistering(false);
        return;
      }

      if (data.user) {
        await supabase.from("profiles").upsert({
          id: data.user.id,
          full_name: trimmedName,
          class_name: trimmedClass || null,
        });
      }

      window.location.assign(safeRedirect);
    } catch {
      setRegError("Network error during registration. Please try again.");
      setIsRegistering(false);
    }
  };

  const handleVerifyOtp = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!pendingEmail || isVerifyingOtp) return;

    const cleanToken = otpCode.replace(/\s+/g, "");
    if (!/^\d{6,8}$/.test(cleanToken)) {
      setRegError("Enter the 6-digit numeric OTP sent to your email.");
      return;
    }

    setRegError(null);
    setOtpInfo(null);
    setIsVerifyingOtp(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.verifyOtp({
        email: pendingEmail,
        token: cleanToken,
        type: "signup",
      });

      if (error) {
        setRegError(
          error.message || "Invalid or expired OTP code. Please try again.",
        );
        setIsVerifyingOtp(false);
        return;
      }

      if (data.user) {
        await supabase.from("profiles").upsert({
          id: data.user.id,
          full_name: fullName.trim(),
          class_name: className.trim() || null,
        });
      }

      window.location.assign(safeRedirect);
    } catch {
      setRegError("Network error while verifying OTP. Please try again.");
      setIsVerifyingOtp(false);
    }
  };

  const handleResendOtp = async () => {
    if (!pendingEmail || isResendingOtp) return;

    setRegError(null);
    setOtpInfo(null);
    setIsResendingOtp(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: pendingEmail,
      });

      if (error) {
        setRegError(error.message);
      } else {
        setOtpInfo("A fresh 6-digit code has been sent to your email.");
      }
    } catch {
      setRegError("Unable to resend OTP right now.");
    } finally {
      setIsResendingOtp(false);
    }
  };

  return (
    <>
      {/* =================================================================
          1. DEDICATED MOBILE UI (< 768px): Aurora Prism Glass + Smooth CSS Motion
         ================================================================= */}
      <div className="studyos-mobile-entrance relative mx-auto w-full max-w-[390px] md:hidden">
        {/* Breathing Ambient Violet & Purple Aura */}
        <div
          aria-hidden="true"
          className="studyos-mobile-aura pointer-events-none absolute -top-14 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-gradient-to-r from-violet-600/35 via-fuchsia-500/25 to-purple-500/30 blur-3xl"
        />

        {/* Gently Floating Decorative Study Badges Above Card */}
        <div className="mb-4 flex items-center justify-between px-1">
          <div className="studyos-float-badge-1 inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/10 px-3 py-1 text-[11px] font-medium text-violet-200 backdrop-blur-md shadow-[0_0_20px_rgba(139,92,246,0.22)]">
            <Timer className="h-3 w-3 text-violet-300" />
            <span>Deep Focus</span>
          </div>

          <div className="studyos-float-badge-2 inline-flex items-center gap-1.5 rounded-full border border-purple-400/25 bg-purple-500/10 px-3 py-1 text-[11px] font-medium text-purple-200 backdrop-blur-md shadow-[0_0_20px_rgba(168,85,247,0.2)]">
            <BookOpen className="h-3 w-3 text-violet-300" />
            <span>Smart Planner</span>
          </div>
        </div>

        {/* Outer Gradient Rim */}
        <div className="relative rounded-[28px] bg-gradient-to-b from-violet-400/55 via-purple-500/25 to-white/10 p-[1.5px] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85),0_0_42px_-10px_rgba(139,92,246,0.42)]">
          {/* Inner Frosted Glass Surface */}
          <div className="relative overflow-hidden rounded-[26.5px] bg-[#0a0e1d]/92 px-5 pb-6 pt-6 backdrop-blur-2xl">
            {/* Top Aurora Prism Highlight */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-violet-300 to-transparent opacity-80"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-purple-600/25 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-12 -left-12 h-36 w-36 rounded-full bg-violet-500/15 blur-2xl"
            />

            {/* Smooth Sliding Segmented Glass Pill Switcher */}
            {!pendingEmail && (
              <div className="relative mb-5 grid grid-cols-2 rounded-2xl border border-white/10 bg-white/[0.04] p-1">
                {/* Sliding Active Indicator */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-1 top-1 w-[calc(50%-4px)] rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 shadow-[0_0_18px_rgba(124,58,237,0.55)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isRegister
                      ? "translate-x-[calc(100%+4px)]"
                      : "translate-x-1"
                  }`}
                />

                <button
                  type="button"
                  onClick={() => setAuthMode(false)}
                  className={`relative z-10 rounded-xl py-2 text-xs font-semibold transition-colors duration-200 cursor-pointer ${
                    !isRegister
                      ? "text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Sign In
                </button>

                <button
                  type="button"
                  onClick={() => setAuthMode(true)}
                  className={`relative z-10 rounded-xl py-2 text-xs font-semibold transition-colors duration-200 cursor-pointer ${
                    isRegister
                      ? "text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Create Account
                </button>
              </div>
            )}

            {/* Animated Panel Switcher */}
            {pendingEmail ? (
              /* MOBILE OTP VERIFICATION VIEW */
              <div key="mobile-otp" className="studyos-panel-slide-right">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-violet-400/40 bg-violet-500/20 text-violet-200 shadow-[0_0_20px_rgba(139,92,246,0.35)]">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      Verify Email OTP
                    </h2>
                    <p className="truncate text-xs text-slate-400">
                      Code sent to{" "}
                      <span className="font-mono text-violet-300">
                        {pendingEmail}
                      </span>
                    </p>
                  </div>
                </div>

                {regError && (
                  <div
                    role="alert"
                    className="mt-3.5 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <span>{regError}</span>
                  </div>
                )}

                {otpInfo && (
                  <div
                    role="status"
                    className="mt-3.5 flex items-start gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-300"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span>{otpInfo}</span>
                  </div>
                )}

                <form onSubmit={handleVerifyOtp} className="mt-4 space-y-4">
                  <div>
                    <label
                      htmlFor="mobile-otp"
                      className="block text-xs font-medium text-violet-200/90"
                    >
                      6-Digit Verification Code
                    </label>
                    <input
                      id="mobile-otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={8}
                      required
                      disabled={isVerifyingOtp}
                      value={otpCode}
                      onChange={(e) =>
                        setOtpCode(e.target.value.replace(/\D/g, ""))
                      }
                      placeholder="123456"
                      className="mt-2 h-12 w-full rounded-2xl border border-violet-400/30 bg-white/[0.04] px-3 text-center font-mono text-xl font-bold tracking-[0.35em] text-white placeholder:text-slate-600 focus:border-violet-400 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isVerifyingOtp}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-violet-300/40 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 text-sm font-semibold text-white shadow-[0_0_25px_rgba(139,92,246,0.5)] transition-transform duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                  >
                    {isVerifyingOtp ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Verifying...</span>
                      </>
                    ) : (
                      "Verify & Enter StudyOS"
                    )}
                  </button>
                </form>

                <div className="mt-4 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={isResendingOtp}
                    className="inline-flex items-center gap-1.5 font-semibold text-violet-300 hover:text-white disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isResendingOtp ? "animate-spin" : ""}`}
                    />
                    <span>{isResendingOtp ? "Sending..." : "Resend OTP"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPendingEmail(null);
                      setOtpCode("");
                      setRegError(null);
                      setOtpInfo(null);
                    }}
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    Change email
                  </button>
                </div>
              </div>
            ) : !isRegister ? (
              /* MOBILE SIGN IN VIEW */
              <div key="mobile-login" className="studyos-panel-slide-left">
                <div className="mb-4">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                    <Sparkles className="h-3 w-3" />
                    <span>Welcome Back</span>
                  </div>
                  <h2 className="mt-1 bg-gradient-to-r from-white via-violet-100 to-purple-200 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
                    Sign In
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Access your classes, tasks &amp; exam schedule
                  </p>
                </div>

                {loginError && (
                  <div
                    role="alert"
                    className="mb-3.5 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <span>{loginError}</span>
                  </div>
                )}

                <form
                  onSubmit={handleLoginSubmit}
                  className="space-y-3.5"
                  noValidate
                >
                  <div>
                    <label
                      htmlFor="m-login-email"
                      className="mb-1.5 block text-[11px] font-medium text-violet-200/90"
                    >
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300/75" />
                      <input
                        id="m-login-email"
                        type="email"
                        autoComplete="email"
                        required
                        disabled={isLoggingIn}
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="student@example.com"
                        className="h-11 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 transition-all duration-200 focus:border-violet-400/70 focus:bg-violet-500/[0.08] focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="m-login-password"
                      className="mb-1.5 block text-[11px] font-medium text-violet-200/90"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300/75" />
                      <input
                        id="m-login-password"
                        type={showMobilePassword ? "text" : "password"}
                        autoComplete="current-password"
                        required
                        disabled={isLoggingIn}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        className="h-11 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-10 pr-10 text-sm text-white placeholder:text-slate-500 transition-all duration-200 focus:border-violet-400/70 focus:bg-violet-500/[0.08] focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowMobilePassword((v) => !v)}
                        aria-label={
                          showMobilePassword ? "Hide password" : "Show password"
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showMobilePassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>

                    <div className="mt-2 flex justify-end">
                      <Link
                        href="/forgot-password"
                        className="text-xs font-semibold text-violet-300 hover:text-violet-200 hover:underline"
                      >
                        Forgot password?
                      </Link>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoggingIn}
                    className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 text-sm font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                  >
                    {isLoggingIn ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Signing In...</span>
                      </>
                    ) : (
                      "Sign In"
                    )}
                  </button>
                </form>
              </div>
            ) : (
              /* MOBILE REGISTER VIEW */
              <div key="mobile-register" className="studyos-panel-slide-right">
                <div className="mb-4">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                    <Sparkles className="h-3 w-3" />
                    <span>Join StudyOS</span>
                  </div>
                  <h2 className="mt-1 bg-gradient-to-r from-white via-violet-100 to-purple-200 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
                    Create Account
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Organize subjects, timetables &amp; exams in seconds
                  </p>
                </div>

                {regError && (
                  <div
                    role="alert"
                    className="mb-3.5 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <span>{regError}</span>
                  </div>
                )}

                <form
                  onSubmit={handleRegisterSubmit}
                  className="space-y-3"
                  noValidate
                >
                  <div className="grid grid-cols-5 gap-2.5">
                    <div className="col-span-3">
                      <label
                        htmlFor="m-reg-name"
                        className="mb-1 block text-[11px] font-medium text-violet-200/90"
                      >
                        Full Name
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-violet-300/75" />
                        <input
                          id="m-reg-name"
                          type="text"
                          autoComplete="name"
                          required
                          disabled={isRegistering}
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Your name"
                          className="h-10 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-8 pr-2.5 text-xs text-white placeholder:text-slate-500 transition-all duration-200 focus:border-violet-400/70 focus:bg-violet-500/[0.08] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="col-span-2">
                      <label
                        htmlFor="m-reg-class"
                        className="mb-1 block text-[11px] font-medium text-violet-200/90"
                      >
                        Class (Opt.)
                      </label>
                      <div className="relative">
                        <GraduationCap className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-violet-300/75" />
                        <input
                          id="m-reg-class"
                          type="text"
                          disabled={isRegistering}
                          value={className}
                          onChange={(e) => setClassName(e.target.value)}
                          placeholder="12th / BTech"
                          className="h-10 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-8 pr-2 text-xs text-white placeholder:text-slate-500 transition-all duration-200 focus:border-violet-400/70 focus:bg-violet-500/[0.08] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="m-reg-email"
                      className="mb-1 block text-[11px] font-medium text-violet-200/90"
                    >
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300/75" />
                      <input
                        id="m-reg-email"
                        type="email"
                        autoComplete="email"
                        required
                        disabled={isRegistering}
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="student@example.com"
                        className="h-10 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-10 pr-3.5 text-xs text-white placeholder:text-slate-500 transition-all duration-200 focus:border-violet-400/70 focus:bg-violet-500/[0.08] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="m-reg-password"
                      className="mb-1 block text-[11px] font-medium text-violet-200/90"
                    >
                      Password (Min. 8 chars)
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300/75" />
                      <input
                        id="m-reg-password"
                        type={showMobilePassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        disabled={isRegistering}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min. 8 characters"
                        className="h-10 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-10 pr-10 text-xs text-white placeholder:text-slate-500 transition-all duration-200 focus:border-violet-400/70 focus:bg-violet-500/[0.08] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowMobilePassword((v) => !v)}
                        aria-label={
                          showMobilePassword ? "Hide password" : "Show password"
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showMobilePassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isRegistering}
                    className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 text-sm font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                  >
                    {isRegistering ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Creating Account...</span>
                      </>
                    ) : (
                      "Create Student Account"
                    )}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* =================================================================
          2. DESKTOP UI (>= 768px): Original Diagonal Curtain Card (Untouched)
         ================================================================= */}
      <div className="studyos-auth-shell hidden md:block">
        <main
          className={`studyos-auth-card${isRegister ? " active" : ""}`}
          id="authCard"
        >
          <div className="studyos-curved-shape" aria-hidden="true" />
          <div className="studyos-curved-shape2" aria-hidden="true" />

          {/* LOGIN PANEL */}
          <section
            ref={loginBoxRef}
            className="studyos-form-box login"
            aria-label="Sign in"
          >
            <h1 className="studyos-form-title">Sign In</h1>
            <p className="text-xs text-secondary">
              Access your StudyOS classes, tasks &amp; exams
            </p>

            {loginError && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-[11.5px] text-rose-300"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} noValidate>
              <div className="studyos-input-box">
                <input
                  type="email"
                  id="loginEmail"
                  name="email"
                  placeholder=" "
                  required
                  autoComplete="email"
                  disabled={isLoggingIn}
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                />
                <label htmlFor="loginEmail">Email Address</label>
              </div>

              <div className="studyos-input-box">
                <input
                  type="password"
                  id="loginPassword"
                  name="password"
                  placeholder=" "
                  required
                  autoComplete="current-password"
                  disabled={isLoggingIn}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                />
                <label htmlFor="loginPassword">Password</label>
              </div>

              <div className="mt-2 flex justify-end">
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-violet-400 transition-colors hover:text-violet-300 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              <button
                type="submit"
                className="studyos-btn-submit"
                disabled={isLoggingIn}
              >
                {isLoggingIn ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Signing In...</span>
                  </>
                ) : (
                  "Sign In"
                )}
              </button>

              <p className="studyos-switch-row">
                Don&apos;t have an account?
                <button
                  type="button"
                  className="studyos-switch-btn"
                  onClick={() => setAuthMode(true)}
                >
                  Sign Up
                </button>
              </p>
            </form>
          </section>

          <aside
            className="studyos-info-content login"
            aria-hidden={isRegister}
          >
            <h2 className="studyos-accent-heading">
              Welcome
              <br />
              <em>Back!</em>
            </h2>
            <p className="studyos-info-copy">
              Sign in to pick up your study schedule right where you left off.
            </p>
          </aside>

          {/* REGISTER / OTP PANEL */}
          <section
            ref={registerBoxRef}
            className="studyos-form-box register"
            aria-label="Create account"
          >
            {pendingEmail ? (
              <div>
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-violet-400/35 bg-violet-500/15 text-violet-300">
                    <KeyRound className="h-4 w-4" />
                  </div>
                  <div>
                    <h1 className="text-lg font-bold tracking-tight text-primary">
                      Verify Email OTP
                    </h1>
                    <p className="truncate text-[11.5px] text-secondary">
                      Sent to{" "}
                      <span className="font-mono text-primary">
                        {pendingEmail}
                      </span>
                    </p>
                  </div>
                </div>

                {regError && (
                  <div
                    role="alert"
                    className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-[11.5px] text-rose-300"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                    <span>{regError}</span>
                  </div>
                )}

                {otpInfo && (
                  <div
                    role="status"
                    className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-[11.5px] text-emerald-300"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>{otpInfo}</span>
                  </div>
                )}

                <form onSubmit={handleVerifyOtp} className="mt-4">
                  <label
                    htmlFor="curtain-otp"
                    className="block text-xs font-medium text-secondary"
                  >
                    6-Digit Verification Code
                  </label>
                  <input
                    id="curtain-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={8}
                    required
                    disabled={isVerifyingOtp}
                    value={otpCode}
                    onChange={(e) =>
                      setOtpCode(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="123456"
                    className="mt-2 h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-center font-mono text-xl font-bold tracking-[0.35em] text-primary placeholder:text-muted focus:border-violet-400 focus:outline-none"
                  />

                  <button
                    type="submit"
                    className="studyos-btn-submit"
                    disabled={isVerifyingOtp}
                  >
                    {isVerifyingOtp ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Verifying...</span>
                      </>
                    ) : (
                      "Verify & Enter StudyOS"
                    )}
                  </button>
                </form>

                <div className="mt-4 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={isResendingOtp}
                    className="inline-flex items-center gap-1.5 font-semibold text-violet-400 hover:text-violet-300 disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${isResendingOtp ? "animate-spin" : ""}`}
                    />
                    <span>{isResendingOtp ? "Sending..." : "Resend OTP"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPendingEmail(null);
                      setOtpCode("");
                      setRegError(null);
                      setOtpInfo(null);
                    }}
                    className="text-secondary hover:text-primary cursor-pointer"
                  >
                    Change email
                  </button>
                </div>
              </div>
            ) : (
              <>
                <h1 className="studyos-form-title">Register</h1>
                <p className="text-xs text-secondary">
                  Create your personal student account
                </p>

                {regError && (
                  <div
                    role="alert"
                    className="mt-2.5 flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-[11.5px] text-rose-300"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                    <span>{regError}</span>
                  </div>
                )}

                <form onSubmit={handleRegisterSubmit} noValidate>
                  <div className="grid grid-cols-5 gap-3">
                    <div className="studyos-input-box col-span-3">
                      <input
                        type="text"
                        id="regFullName"
                        name="fullName"
                        placeholder=" "
                        required
                        autoComplete="name"
                        disabled={isRegistering}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                      <label htmlFor="regFullName">Full Name</label>
                    </div>

                    <div className="studyos-input-box col-span-2">
                      <input
                        type="text"
                        id="regClass"
                        name="className"
                        placeholder=" "
                        disabled={isRegistering}
                        value={className}
                        onChange={(e) => setClassName(e.target.value)}
                      />
                      <label htmlFor="regClass">Class (Opt.)</label>
                    </div>
                  </div>

                  <div className="studyos-input-box">
                    <input
                      type="email"
                      id="regEmail"
                      name="email"
                      placeholder=" "
                      required
                      autoComplete="email"
                      disabled={isRegistering}
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                    />
                    <label htmlFor="regEmail">Email Address</label>
                  </div>

                  <div className="studyos-input-box">
                    <input
                      type="password"
                      id="regPassword"
                      name="password"
                      placeholder=" "
                      required
                      autoComplete="new-password"
                      disabled={isRegistering}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                    />
                    <label htmlFor="regPassword">Password (Min. 8 chars)</label>
                  </div>

                  <button
                    type="submit"
                    className="studyos-btn-submit"
                    disabled={isRegistering}
                  >
                    {isRegistering ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Creating Account...</span>
                      </>
                    ) : (
                      "Register"
                    )}
                  </button>

                  <p className="studyos-switch-row">
                    Already have an account?
                    <button
                      type="button"
                      className="studyos-switch-btn"
                      onClick={() => setAuthMode(false)}
                    >
                      Sign In
                    </button>
                  </p>
                </form>
              </>
            )}
          </section>

          <aside
            className="studyos-info-content register"
            aria-hidden={!isRegister}
          >
            <h2 className="studyos-accent-heading">
              <em>Welcome!</em>
            </h2>
            <p className="studyos-info-copy">
              Organize your subjects, timetable, and exam countdowns in seconds.
            </p>
          </aside>
        </main>
      </div>
    </>
  );
}
