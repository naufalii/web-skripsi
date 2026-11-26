import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { getDb, isDatabaseConfigured } from "@/db";
import { getServerSession } from "@/lib/session";
import { getWorkspaceOverviewData } from "@/server/queries";

export default async function DashboardHomePage() {
  if (!isDatabaseConfigured()) {
    return null;
  }

  const session = await getServerSession();
  if (!session?.user) {
    redirect("/masuk");
  }

  const overview = await getWorkspaceOverviewData(getDb(), session.user.id);
  return <DashboardClient initialOverview={overview} />;
}
