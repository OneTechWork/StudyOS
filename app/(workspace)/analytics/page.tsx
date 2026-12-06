import { connection } from "next/server";
import { getWorkspaceAnalyticsData } from "@/lib/queries/analytics";
import { AnalyticsDashboard } from "@/components/analytics/analytics-dashboard";

export default async function AnalyticsPage() {
  await connection();

  const data = await getWorkspaceAnalyticsData();

  return <AnalyticsDashboard data={data} />;
}
