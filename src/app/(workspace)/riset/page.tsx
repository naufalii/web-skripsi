import { redirect } from "next/navigation";
import { RisetClient } from "@/components/riset/riset-client";
import { getDb, isDatabaseConfigured } from "@/db";
import { getServerSession } from "@/lib/session";
import { getRisetWorkspaceData } from "@/server/queries";

export default async function RisetPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  if (!isDatabaseConfigured()) {
    return null;
  }

  const session = await getServerSession();
  if (!session?.user) {
    redirect("/masuk?lanjut=/riset");
  }

  const [data, params] = await Promise.all([
    getRisetWorkspaceData(getDb(), session.user.id),
    searchParams,
  ]);

  return <RisetClient initialData={data} initialTab={params.tab} />;
}
