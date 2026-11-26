import { redirect } from "next/navigation";
import { RitmeClient } from "@/components/ritme/ritme-client";
import { getDb, isDatabaseConfigured } from "@/db";
import { getServerSession } from "@/lib/session";
import { getRitmeWorkspaceData } from "@/server/queries";

export default async function RitmePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; aksi?: string }>;
}) {
  if (!isDatabaseConfigured()) {
    return null;
  }

  const session = await getServerSession();
  if (!session?.user) {
    redirect("/masuk?lanjut=/ritme");
  }

  const [data, params] = await Promise.all([
    getRitmeWorkspaceData(getDb(), session.user.id),
    searchParams,
  ]);

  return (
    <RitmeClient
      initialData={data}
      initialTab={params.tab}
      initialAction={params.aksi}
    />
  );
}
