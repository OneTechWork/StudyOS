import { connection } from "next/server";
import { getUserSubjects } from "@/lib/queries/subjects";
import { getUserTimetable } from "@/lib/queries/timetable";
import { getStudentProfile } from "@/lib/queries/profile";
import { TimetableManager } from "@/components/timetable/timetable-manager";

export default async function TimetablePage() {
  await connection();

  const [subjects, periods, profile] = await Promise.all([
    getUserSubjects(),
    getUserTimetable(),
    getStudentProfile(),
  ]);

  return (
    <TimetableManager
      subjects={subjects}
      periods={periods}
      defaultPeriodMinutes={profile?.defaultPeriodMinutes ?? 60}
    />
  );
}
