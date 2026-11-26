import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppShellChrome } from "@/components/shell/app-shell-chrome";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { getDb, isDatabaseConfigured } from "@/db";
import { getServerSession } from "@/lib/session";
import { getWorkspaceOverviewData } from "@/server/queries";

export default async function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  if (!isDatabaseConfigured()) {
    return (
      <div className="min-h-dvh bg-canvas px-4 py-12 text-ink flex items-center justify-center">
        <Card surface="canvas" className="w-full max-w-lg">
          <CardHeader>
            <CardTitle>Koneksi Basis Data Belum Dikonfigurasi</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm text-ink-subtle">
            <p>
              Atur variabel koneksi basis data pada lingkungan aplikasi untuk
              membuka ruang kerja skripsi.
            </p>
          </CardContent>
          <CardFooter>
            <span className="text-xs text-ink-subtle">SKRIPSI.OS</span>
            <Link
              href="/masuk"
              className="brutal-btn-primary bg-burgundy text-on-accent px-4 py-2 text-xs font-semibold"
            >
              Ke Halaman Masuk
            </Link>
          </CardFooter>
        </Card>
      </div>
    );
  }

  const session = await getServerSession();
  if (!session?.user) {
    redirect("/masuk");
  }

  const db = getDb();
  const initialOverview = await getWorkspaceOverviewData(db, session.user.id);

  return (
    <AppShellChrome
      initialOverview={initialOverview}
      user={{
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
      }}
    >
      {children}
    </AppShellChrome>
  );
}
