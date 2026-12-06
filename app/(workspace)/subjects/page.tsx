import { connection } from "next/server";
import { getUserSubjects } from "@/lib/queries/subjects";
import { SubjectsManager } from "@/components/subjects/subjects-manager";

export default async function SubjectsPage() {
  await connection();

  const subjects = await getUserSubjects();

  return <SubjectsManager subjects={subjects} />;
}
