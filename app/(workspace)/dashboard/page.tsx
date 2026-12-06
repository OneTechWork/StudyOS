import { connection } from "next/server";
import { getWorkspaceAnalyticsData } from "@/lib/queries/analytics";
import { DashboardOverview } from "@/components/dashboard/dashboard-overview";

export default async function DashboardPage() {
  await connection();

  const data = await getWorkspaceAnalyticsData();

  return <DashboardOverview data={data} />;
}
