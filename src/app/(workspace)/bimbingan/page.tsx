import { redirect } from "next/navigation";
import { BimbinganClient } from "@/components/bimbingan/bimbingan-client";
import { getDb, isDatabaseConfigured } from "@/db";
import { getServerSession } from "@/lib/session";
import { getBimbinganWorkspaceData } from "@/server/queries";

export default async function BimbinganPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; aksi?: string }>;
}) {
  if (!isDatabaseConfigured()) {
    return null;
  }

  const session = await getServerSession();
  if (!session?.user) {
    redirect("/masuk?lanjut=/bimbingan");
  }

  const [data, params] = await Promise.all([
    getBimbinganWorkspaceData(getDb(), session.user.id),
    searchParams,
  ]);

  return (
    <BimbinganClient
      initialData={data}
      initialTab={params.tab}
      initialAction={params.aksi}
    />
  );
}
