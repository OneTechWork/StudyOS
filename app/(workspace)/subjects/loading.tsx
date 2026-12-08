import { WorkspacePageSkeleton } from "@/components/layout/workspace-skeleton";

export default function SubjectsLoading() {
  return (
    <WorkspacePageSkeleton kpiCount={3} bodyVariant="grid3" cardCount={3} />
  );
}
