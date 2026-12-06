import { connection } from "next/server";
import { getUserSubjects } from "@/lib/queries/subjects";
import { getUserStudySessions } from "@/lib/queries/study-sessions";
import { FocusManager } from "@/components/focus/focus-manager";

export default async function FocusPage() {
  await connection();

  const [subjects, sessions] = await Promise.all([
    getUserSubjects(),
    getUserStudySessions(),
  ]);

  return <FocusManager subjects={subjects} sessions={sessions} />;
}
