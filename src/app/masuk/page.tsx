import { redirect } from "next/navigation";
import { AuthCardForm } from "@/components/auth/auth-card-form";
import { isDatabaseConfigured } from "@/db";
import { getConfiguredOAuthProviders } from "@/lib/auth";
import { getServerSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function MasukPage({
  searchParams,
}: {
  searchParams: Promise<{ lanjut?: string }>;
}) {
  const session = await getServerSession();
  if (session?.user) {
    redirect("/");
  }

  const params = await searchParams;
  const safeRedirect =
    params.lanjut && params.lanjut.startsWith("/") ? params.lanjut : "/";

  return (
    <AuthCardForm
      mode="masuk"
      databaseConfigured={isDatabaseConfigured()}
      redirectTo={safeRedirect}
      oauthProviders={getConfiguredOAuthProviders()}
    />
  );
}
