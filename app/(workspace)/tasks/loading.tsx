import { WorkspacePageSkeleton } from "@/components/layout/workspace-skeleton";

export default function TasksLoading() {
  return <WorkspacePageSkeleton kpiCount={3} bodyVariant="list" cardCount={4} />;
}
