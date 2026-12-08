import { connection } from "next/server";
import { getUserSubjects } from "@/lib/queries/subjects";
import { getFocusPageData } from "@/lib/queries/study-sessions";
import { getStudentProfile } from "@/lib/queries/profile";
import { FocusManager } from "@/components/focus/focus-manager";

export default async function FocusPage() {
  await connection();

  const [subjects, focusData, profile] = await Promise.all([
    getUserSubjects(),
    getFocusPageData(40),
    getStudentProfile(),
  ]);

  return (
    <FocusManager
      subjects={subjects}
      sessions={focusData.sessions}
      stats={focusData.stats}
      focusDefaults={
        profile
          ? {
              defaultFocusMinutes: profile.defaultFocusMinutes,
              defaultBreakMinutes: profile.defaultBreakMinutes,
              strictLockdownDefault: profile.strictLockdownDefault,
              alarmSoundEnabled: profile.alarmSoundEnabled,
            }
          : undefined
      }
    />
  );
}
