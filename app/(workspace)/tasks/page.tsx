import { connection } from "next/server";
import { getUserSubjects } from "@/lib/queries/subjects";
import { getUserTasks } from "@/lib/queries/tasks";
import { TasksManager } from "@/components/tasks/tasks-manager";

export default async function TasksPage() {
  await connection();

  const [subjects, tasks] = await Promise.all([
    getUserSubjects(),
    getUserTasks(),
  ]);

  return <TasksManager subjects={subjects} tasks={tasks} />;
}
