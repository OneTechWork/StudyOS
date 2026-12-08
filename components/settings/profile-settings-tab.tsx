"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, Loader2, Palette, School, User } from "lucide-react";
import type { SubjectColor } from "@/types";
import { cn } from "@/lib/utils";
import {
  AVATAR_ACCENT_OPTIONS,
  type StudentSettingsData,
} from "@/lib/constants/settings";
import { updateProfileIdentityAction } from "@/lib/actions/profile";
import {
  DOT_GLOW_CLASSES,
  FloatingSaveBar,
  MONOGRAM_GLOW_STYLES,
  getInitials,
  type SettingsBanner,
} from "./settings-shared";

export interface ProfileSettingsTabProps {
  profile: StudentSettingsData;
  onBanner: (banner: SettingsBanner) => void;
}

export function ProfileSettingsTab({
  profile,
  onBanner,
}: ProfileSettingsTabProps) {
  const router = useRouter();

  const [fullName, setFullName] = React.useState(profile.fullName);
  const [className, setClassName] = React.useState(profile.className);
  const [schoolName, setSchoolName] = React.useState(profile.schoolName);
  const [streamOrBoard, setStreamOrBoard] = React.useState(
    profile.streamOrBoard,
  );
  const [academicYear, setAcademicYear] = React.useState(profile.academicYear);
  const [bio, setBio] = React.useState(profile.bio);
  const [avatarColor, setAvatarColor] = React.useState<SubjectColor>(
    profile.avatarColor,
  );
  const [isSaving, setIsSaving] = React.useState(false);

  const isDirty =
    fullName !== profile.fullName ||
    className !== profile.className ||
    schoolName !== profile.schoolName ||
    streamOrBoard !== profile.streamOrBoard ||
    academicYear !== profile.academicYear ||
    bio !== profile.bio ||
    avatarColor !== profile.avatarColor;

  const handleDiscard = () => {
    setFullName(profile.fullName);
    setClassName(profile.className);
    setSchoolName(profile.schoolName);
    setStreamOrBoard(profile.streamOrBoard);
    setAcademicYear(profile.academicYear);
    setBio(profile.bio);
    setAvatarColor(profile.avatarColor);
    onBanner(null);
  };

  const handleSaveIdentity = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (isSaving) return;

    onBanner(null);
    setIsSaving(true);
    try {
      const result = await updateProfileIdentityAction({
        fullName,
        className,
        schoolName,
        streamOrBoard,
        academicYear,
        bio,
        avatarColor,
      });

      if (!result.success) {
        onBanner({
          type: "error",
          message: result.error ?? "Unable to save profile.",
        });
      } else {
        onBanner({
          type: "success",
          message: result.message ?? "Profile & academic identity saved.",
        });
        setFullName(fullName.trim());
        setClassName(className.trim());
        setSchoolName(schoolName.trim());
        setStreamOrBoard(streamOrBoard.trim());
        setAcademicYear(academicYear.trim() || "2026–27");
        setBio(bio.trim());
        router.refresh();
      }
    } catch {
      onBanner({
        type: "error",
        message: "Network error while saving profile.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Live Monogram & Accent Ring Card */}
      <section className="glass-card relative overflow-hidden rounded-3xl p-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-violet-500/20 blur-2xl"
        />

        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
          <div className="flex flex-col items-center gap-3.5 sm:flex-row">
            <div
              className={cn(
                "flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border font-mono text-xl font-bold transition-all",
                MONOGRAM_GLOW_STYLES[avatarColor],
              )}
            >
              {getInitials(fullName)}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <h2 className="truncate text-base font-bold text-white">
                  {fullName || "Student"}
                </h2>
                {className.trim() && (
                  <span className="rounded-full border border-violet-400/40 bg-violet-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-violet-200">
                    {className.trim()}
                  </span>
                )}
                {streamOrBoard.trim() && (
                  <span className="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-200">
                    {streamOrBoard.trim()}
                  </span>
                )}
              </div>
              <p className="mt-1 truncate text-xs text-slate-400">
                {profile.email}
                {schoolName.trim() ? ` • ${schoolName.trim()}` : ""}
              </p>
            </div>
          </div>

          {/* Accent Color Ring Picker */}
          <div className="shrink-0">
            <p className="mb-2 flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-300 sm:justify-end">
              <Palette className="h-3.5 w-3.5 text-violet-300" />
              <span>Monogram Glow</span>
            </p>
            <div className="flex items-center gap-2">
              {AVATAR_ACCENT_OPTIONS.map((option) => {
                const dotGlow =
                  DOT_GLOW_CLASSES[option.value] ?? DOT_GLOW_CLASSES.violet;
                const selected = avatarColor === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-label={`Select ${option.label} monogram accent`}
                    onClick={() => setAvatarColor(option.value)}
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full border transition-transform cursor-pointer",
                      selected
                        ? "scale-110 border-white ring-2 ring-violet-400/60"
                        : "border-white/10 opacity-75 hover:opacity-100",
                    )}
                  >
                    <span className={cn("h-4 w-4 rounded-full", dotGlow)} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Academic Identity Form */}
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="border-b border-white/[0.08] pb-4">
          <h3 className="text-sm font-bold tracking-tight text-white">
            Academic Identity
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Shown across your dashboard greeting, workspace header, and PDF
            reports
          </p>
        </div>

        <form
          id="profile-identity-form"
          onSubmit={handleSaveIdentity}
          className="mt-5 space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prof-name"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-violet-200/90"
              >
                <User className="h-3.5 w-3.5 text-violet-300" />
                <span>
                  Full Name <span className="text-rose-400">*</span>
                </span>
              </label>
              <input
                id="prof-name"
                type="text"
                required
                disabled={isSaving}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Faiz Khan"
                className="h-11 w-full rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/65 focus:bg-violet-500/[0.07] focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="prof-class"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-violet-200/90"
              >
                <GraduationCap className="h-3.5 w-3.5 text-violet-300" />
                <span>Class / Grade</span>
              </label>
              <input
                id="prof-class"
                type="text"
                disabled={isSaving}
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="e.g. Class 12 • Section A"
                className="h-11 w-full rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/65 focus:bg-violet-500/[0.07] focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="prof-school"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300"
              >
                <School className="h-3.5 w-3.5 text-cyan-300" />
                <span>School / College</span>
              </label>
              <input
                id="prof-school"
                type="text"
                disabled={isSaving}
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="e.g. St. Xavier's"
                className="h-11 w-full rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/65 focus:bg-violet-500/[0.07] focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="prof-board"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Board / Stream
              </label>
              <input
                id="prof-board"
                type="text"
                disabled={isSaving}
                value={streamOrBoard}
                onChange={(e) => setStreamOrBoard(e.target.value)}
                placeholder="e.g. CBSE • PCM"
                className="h-11 w-full rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/65 focus:bg-violet-500/[0.07] focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="prof-session"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Academic Session
              </label>
              <input
                id="prof-session"
                type="text"
                disabled={isSaving}
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="e.g. 2026–27"
                className="h-11 w-full rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3.5 font-mono text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/65 focus:bg-violet-500/[0.07] focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="prof-bio"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Academic Target / Bio{" "}
              <span className="text-slate-500">(Optional)</span>
            </label>
            <textarea
              id="prof-bio"
              rows={3}
              disabled={isSaving}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Write your target score, exam goal, or daily study motto..."
              className="w-full rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/65 focus:bg-violet-500/[0.07] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="flex items-center justify-end border-t border-white/[0.08] pt-4">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all hover:scale-[1.02] disabled:opacity-60 cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Saving Profile...</span>
                </>
              ) : (
                "Save Profile"
              )}
            </button>
          </div>
        </form>
      </section>

      <FloatingSaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        saveLabel="Save Profile"
        onDiscard={handleDiscard}
        formId="profile-identity-form"
      />
    </div>
  );
}
