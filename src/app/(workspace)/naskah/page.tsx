import { redirect } from "next/navigation";
import { NaskahClient } from "@/components/naskah/naskah-client";
import { getDb, isDatabaseConfigured } from "@/db";
import { getServerSession } from "@/lib/session";
import { getNaskahWorkspaceData } from "@/server/queries";

export default async function NaskahPage() {
  if (!isDatabaseConfigured()) {
    return null;
  }

  const session = await getServerSession();
  if (!session?.user) {
    redirect("/masuk?lanjut=/naskah");
  }

  const data = await getNaskahWorkspaceData(
    getDb(),
    session.user.id,
    session.user.name
  );

  return <NaskahClient initialData={data} />;
}
