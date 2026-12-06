"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  RefreshCw,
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
    if (typeof window !== "undefined") {
      const targetPath = nextIsRegister ? "/register" : "/login";
      window.history.replaceState(null, "", targetPath);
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

      // Full page navigation ensures fresh auth cookies are sent cleanly to server & proxy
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

    if (!trimmedEmail || !trimmedEmail.includes("@")) {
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

      window.location.assign("/dashboard");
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

      window.location.assign("/dashboard");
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
    <div className="studyos-auth-shell">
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

        <aside className="studyos-info-content login" aria-hidden={isRegister}>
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
  );
}
