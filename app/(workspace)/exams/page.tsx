import { connection } from "next/server";
import { getUserSubjects } from "@/lib/queries/subjects";
import { getUserExams } from "@/lib/queries/exams";
import { ExamsManager } from "@/components/exams/exams-manager";

export default async function ExamsPage() {
  await connection();

  const [subjects, exams] = await Promise.all([
    getUserSubjects(),
    getUserExams(),
  ]);

  return <ExamsManager subjects={subjects} exams={exams} />;
}
