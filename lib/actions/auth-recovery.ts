"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export interface RecoveryActionResult {
  success: boolean;
  error?: string;
  message?: string;
}

function resolveSafeOrigin(rawHost: string | null, rawProto: string | null): string {
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configuredSiteUrl) {
    try {
      return new URL(configuredSiteUrl).origin;
    } catch {
      // Ignore malformed env var and fall back to header validation
    }
  }

  const candidateHost = (rawHost ?? "").trim();
  const isValidHost = /^[a-z0-9.-]+(?::\d{1,5})?$/i.test(candidateHost);
  const safeHost = isValidHost ? candidateHost : "localhost:3000";
  const isLocalHost =
    safeHost.startsWith("localhost") || safeHost.startsWith("127.0.0.1");
  const safeProto =
    isLocalHost && rawProto === "http" ? "http" : isLocalHost ? "http" : "https";

  return `${safeProto}://${safeHost}`;
}

export async function requestPasswordResetAction(
  email: string,
): Promise<RecoveryActionResult> {
  const trimmedEmail = email.trim().toLowerCase();
  if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return {
      success: false,
      error: "Please enter a valid registered email address.",
    };
  }

  const headerStore = await headers();
  const origin = resolveSafeOrigin(
    headerStore.get("host"),
    headerStore.get("x-forwarded-proto"),
  );

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });

  if (error) {
    return {
      success: false,
      error: error.message || "Unable to send password reset link.",
    };
  }

  return {
    success: true,
    message: `Password reset link sent to ${trimmedEmail}. Check your inbox or spam folder.`,
  };
}

export async function completePasswordResetAction(
  newPassword: string,
  confirmPassword: string,
): Promise<RecoveryActionResult> {
  if (newPassword.length < 8) {
    return {
      success: false,
      error: "New password must be at least 8 characters long.",
    };
  }

  if (newPassword !== confirmPassword) {
    return {
      success: false,
      error: "Passwords do not match.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error:
        "Reset link has expired or is invalid. Please request a new password reset link.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    return {
      success: false,
      error: error.message || "Unable to update password.",
    };
  }

  return {
    success: true,
    message: "Password updated successfully! Redirecting to your workspace...",
  };
}
