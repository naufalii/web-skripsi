import { redirect } from "next/navigation";
import { PustakaClient } from "@/components/pustaka/pustaka-client";
import { getDb, isDatabaseConfigured } from "@/db";
import { getServerSession } from "@/lib/session";
import { getPustakaWorkspaceData } from "@/server/queries";

export default async function PustakaPage() {
  if (!isDatabaseConfigured()) {
    return null;
  }

  const session = await getServerSession();
  if (!session?.user) {
    redirect("/masuk?lanjut=/pustaka");
  }

  const data = await getPustakaWorkspaceData(getDb(), session.user.id);
  return <PustakaClient initialData={data} />;
}
