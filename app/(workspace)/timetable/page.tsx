import { connection } from "next/server";
import { getUserSubjects } from "@/lib/queries/subjects";
import { getUserTimetable } from "@/lib/queries/timetable";
import { TimetableManager } from "@/components/timetable/timetable-manager";

export default async function TimetablePage() {
  await connection();

  const [subjects, periods] = await Promise.all([
    getUserSubjects(),
    getUserTimetable(),
  ]);

  return <TimetableManager subjects={subjects} periods={periods} />;
}
