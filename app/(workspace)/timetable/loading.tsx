import { WorkspacePageSkeleton } from "@/components/layout/workspace-skeleton";

export default function TimetableLoading() {
  return (
    <WorkspacePageSkeleton kpiCount={3} bodyVariant="grid3" cardCount={6} />
  );
}
