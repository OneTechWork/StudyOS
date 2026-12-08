import { WorkspacePageSkeleton } from "@/components/layout/workspace-skeleton";

export default function DashboardLoading() {
  return <WorkspacePageSkeleton kpiCount={4} bodyVariant="split" />;
}
