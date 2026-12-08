import { WorkspacePageSkeleton } from "@/components/layout/workspace-skeleton";

export default function ExamsLoading() {
  return (
    <WorkspacePageSkeleton kpiCount={3} bodyVariant="grid2" cardCount={2} />
  );
}
