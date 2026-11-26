import { BookOpen, ShieldCheck } from "lucide-react";
import Link from "next/link";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { getDb, isDatabaseConfigured } from "@/db";
import { getPublicBuddyCardByCode } from "@/server/queries";

const STATUS_LABELS: Record<string, string> = {
  DRAF: "Draf",
  MENUNGGU_KOREKSI_DOSEN: "Menunggu Koreksi",
  REVISI: "Revisi",
  DISETUJUI: "Selesai",
};

export default async function PublicBuddyCheckInPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;

  const card = isDatabaseConfigured()
    ? await getPublicBuddyCardByCode(getDb(), code)
    : null;

  return (
    <div className="min-h-dvh bg-canvas px-4 py-12 text-ink flex flex-col items-center justify-center">
      <div className="w-full max-w-xl space-y-6">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center border-2 border-ink bg-burgundy text-on-accent">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-lg font-bold leading-none text-ink">
                SKRIPSI.OS
              </p>
              <p className="mt-0.5 text-xs text-ink-subtle">
                Kartu Akuntabilitas Publik
              </p>
            </div>
          </div>

          <Badge variant="netral" mono>
            {code.toUpperCase()}
          </Badge>
        </header>

        {!card ? (
          <Card surface="canvas">
            <CardHeader>
              <CardTitle>Kartu Progres Tidak Tersedia</CardTitle>
              <CardDescription>
                Kode undangan ini tidak ditemukan atau akses berbagi telah
                dinonaktifkan oleh pemiliknya.
              </CardDescription>
            </CardHeader>
            <CardFooter>
              <Link
                href="/masuk"
                className="brutal-btn-primary bg-burgundy px-4 py-2 text-xs font-semibold text-on-accent hover:bg-ink hover:text-canvas"
              >
                Masuk ke SKRIPSI.OS
              </Link>
            </CardFooter>
          </Card>
        ) : (
          <Card surface="canvas">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono-tabular inline-flex h-11 w-11 items-center justify-center border-2 border-ink bg-burgundy text-sm font-bold text-on-accent">
                    {card.initials}
                  </span>
                  <div>
                    <CardTitle>{card.displayName}</CardTitle>
                    {card.university ? (
                      <p className="mt-0.5 text-xs font-medium text-ink-subtle">
                        {card.university}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={card.checkedInToday ? "selesai" : "menunggu"}>
                    {card.checkedInToday ? "Sudah Check-in" : "Belum Check-in"}
                  </Badge>
                  <Badge variant="kritis" mono>
                    Streak {card.weeklyStreakDays}/7 Hari
                  </Badge>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0 sm:p-0 divide-y-2 divide-ink">
              <div className="bg-surface px-6 py-4 sm:px-7 space-y-1.5">
                <p className="text-xs font-bold text-ink-subtle">
                  Fokus Topik Skripsi
                </p>
                <p className="text-sm font-bold text-ink">
                  {card.shortProjectTopic}
                </p>
                {card.lastStatusMessage ? (
                  <p className="pt-1 text-xs text-ink-subtle">
                    &ldquo;{card.lastStatusMessage}&rdquo;
                  </p>
                ) : null}
              </div>

              <div className="px-6 py-5 sm:px-7 space-y-4">
                <div className="flex items-center justify-between text-xs font-bold text-ink">
                  <span>Progres Penyelesaian per Bab</span>
                  <span className="font-mono-tabular">
                    Rata-rata {card.overallProgressPercent}%
                  </span>
                </div>

                <div className="divide-y divide-ink/20">
                  {card.chapters.map((ch) => (
                    <div key={ch.code} className="py-3 first:pt-0 last:pb-0 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-ink">{ch.title}</span>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              ch.status === "DISETUJUI"
                                ? "selesai"
                                : ch.status === "MENUNGGU_KOREKSI_DOSEN"
                                  ? "menunggu"
                                  : ch.status === "REVISI"
                                    ? "kritis"
                                    : "draf"
                            }
                          >
                            {STATUS_LABELS[ch.status] ?? ch.status}
                          </Badge>
                          <span className="font-mono-tabular w-10 text-right font-bold text-ink">
                            {ch.completionPercent}%
                          </span>
                        </div>
                      </div>

                      <div className="h-2 w-full border border-ink bg-surface">
                        <div
                          className={
                            ch.status === "DISETUJUI"
                              ? "h-full bg-status-ok"
                              : "h-full bg-burgundy"
                          }
                          style={{ width: `${ch.completionPercent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-start gap-2.5 bg-surface px-6 py-4 sm:px-7 text-xs text-ink-subtle">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-status-ok"
                  aria-hidden="true"
                />
                <span>
                  Halaman publik ini hanya menampilkan persentase bab dan
                  konsistensi mingguan. Isi naskah, catatan dosen, dan bujet
                  tetap tertutup rapat.
                </span>
              </div>
            </CardContent>

            <CardFooter>
              <span className="text-xs text-ink-subtle">
                {card.lastCheckInAt
                  ? `Check-in terakhir: ${new Date(
                      card.lastCheckInAt
                    ).toLocaleDateString("id-ID", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}`
                  : "SKRIPSI.OS"}
              </span>
              <Link
                href="/daftar"
                className="text-xs font-bold text-burgundy underline underline-offset-4 hover:text-ink"
              >
                Kelola skripsi Anda sendiri
              </Link>
            </CardFooter>
          </Card>
        )}
      </div>
    </div>
  );
}
