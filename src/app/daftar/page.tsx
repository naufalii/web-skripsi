import { redirect } from "next/navigation";
import { AuthCardForm } from "@/components/auth/auth-card-form";
import { isDatabaseConfigured } from "@/db";
import { getConfiguredOAuthProviders } from "@/lib/auth";
import { getServerSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function DaftarPage() {
  const session = await getServerSession();
  if (session?.user) {
    redirect("/");
  }

  return (
    <AuthCardForm
      mode="daftar"
      databaseConfigured={isDatabaseConfigured()}
      redirectTo="/"
      oauthProviders={getConfiguredOAuthProviders()}
    />
  );
}
