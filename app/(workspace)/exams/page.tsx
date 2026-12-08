import { connection } from "next/server";
import { getUserSubjects } from "@/lib/queries/subjects";
import { getUserExams } from "@/lib/queries/exams";
import { getStudentProfile } from "@/lib/queries/profile";
import { ExamsManager } from "@/components/exams/exams-manager";

export default async function ExamsPage() {
  await connection();

  const [subjects, exams, profile] = await Promise.all([
    getUserSubjects(),
    getUserExams(),
    getStudentProfile(),
  ]);

  return (
    <ExamsManager
      subjects={subjects}
      exams={exams}
      examAlertDays={profile?.examAlertDays ?? 7}
    />
  );
}
