"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  GitPullRequest,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableEmptyState,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { api } from "@/lib/rpc";
import type {
  ChapterStatus,
  MicroTaskStatus,
  RevisionTicketStatus,
  WorkspaceOverviewDto,
} from "@/server/queries";

const CHAPTER_STATUS_OPTIONS: readonly {
  value: ChapterStatus;
  label: string;
}[] = [
  { value: "DRAF", label: "Draf" },
  { value: "MENUNGGU_KOREKSI_DOSEN", label: "Menunggu Koreksi Dosen" },
  { value: "REVISI", label: "Revisi" },
  { value: "DISETUJUI", label: "Disetujui" },
];

const MICRO_CATEGORY_LABELS: Record<string, string> = {
  PENULISAN: "Penulisan",
  PUSTAKA: "Pustaka",
  IMPLEMENTASI_KODE: "Implementasi Kode",
  OLAH_DATA: "Olah Data",
  REVISI_DOSEN: "Revisi Dosen",
  ADMINISTRASI: "Administrasi",
};

export function DashboardClient({
  initialOverview,
}: {
  initialOverview: WorkspaceOverviewDto;
}) {
  const queryClient = useQueryClient();
  const [waitingExpanded, setWaitingExpanded] = useState(true);

  const overviewQuery = useQuery({
    queryKey: ["workspace", "overview"],
    queryFn: async () => {
      const res = await api.api.workspace.overview.$get();
      if (!res.ok) {
        throw new Error("Gagal memuat data ringkasan.");
      }
      return res.json();
    },
    initialData: initialOverview,
  });

  const overview = overviewQuery.data;

  const chapterStatusMutation = useMutation({
    mutationFn: async ({
      chapterId,
      status,
    }: {
      chapterId: string;
      status: ChapterStatus;
    }) => {
      const res = await api.api.bimbingan.chapters[":id"].status.$patch({
        param: { id: chapterId },
        json: { status },
      });
      if (!res.ok) {
        throw new Error("Gagal memperbarui status siklus bab.");
      }
      return res.json();
    },
    onMutate: async ({ chapterId, status }) => {
      await queryClient.cancelQueries({ queryKey: ["workspace", "overview"] });
      const prev = queryClient.getQueryData<WorkspaceOverviewDto>([
        "workspace",
        "overview",
      ]);
      if (prev) {
        const nextChapters = prev.chapters.map((ch) =>
          ch.id === chapterId
            ? {
                ...ch,
                status,
                completionPercent:
                  status === "DISETUJUI" ? 100 : ch.completionPercent,
              }
            : ch
        );
        const waitingChaptersCount = nextChapters.filter(
          (c) => c.status === "MENUNGGU_KOREKSI_DOSEN"
        ).length;
        const overallProgressPercent =
          nextChapters.length > 0
            ? Math.round(
                nextChapters.reduce((acc, c) => acc + c.completionPercent, 0) /
                  nextChapters.length
              )
            : 0;

        queryClient.setQueryData<WorkspaceOverviewDto>(
          ["workspace", "overview"],
          {
            ...prev,
            chapters: nextChapters,
            waitingQueueActive: waitingChaptersCount > 0,
            counts: {
              ...prev.counts,
              waitingChaptersCount,
              overallProgressPercent,
            },
          }
        );
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["workspace", "overview"], ctx.prev);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
      void queryClient.invalidateQueries({ queryKey: ["bimbingan"] });
    },
  });

  const ticketStatusMutation = useMutation({
    mutationFn: async ({
      ticketId,
      status,
    }: {
      ticketId: string;
      status: RevisionTicketStatus;
    }) => {
      const res = await api.api.bimbingan.tickets[":id"].$patch({
        param: { id: ticketId },
        json: { status },
      });
      if (!res.ok) {
        throw new Error("Gagal memperbarui tiket revisi.");
      }
      return res.json();
    },
    onMutate: async ({ ticketId, status }) => {
      await queryClient.cancelQueries({ queryKey: ["workspace", "overview"] });
      const prev = queryClient.getQueryData<WorkspaceOverviewDto>([
        "workspace",
        "overview",
      ]);
      if (prev) {
        const nextPriority =
          status === "SELESAI"
            ? prev.priorityTickets.filter((t) => t.id !== ticketId)
            : prev.priorityTickets.map((t) =>
                t.id === ticketId ? { ...t, status } : t
              );
        queryClient.setQueryData<WorkspaceOverviewDto>(
          ["workspace", "overview"],
          {
            ...prev,
            priorityTickets: nextPriority,
            counts: {
              ...prev.counts,
              openRevisionTickets: nextPriority.length,
            },
          }
        );
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["workspace", "overview"], ctx.prev);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
      void queryClient.invalidateQueries({ queryKey: ["bimbingan"] });
    },
  });

  const taskStatusMutation = useMutation({
    mutationFn: async ({
      taskId,
      status,
    }: {
      taskId: string;
      status: MicroTaskStatus;
    }) => {
      const res = await api.api.bimbingan["micro-tasks"][":id"].$patch({
        param: { id: taskId },
        json: { status },
      });
      if (!res.ok) {
        throw new Error("Gagal memperbarui target mikro.");
      }
      return res.json();
    },
    onMutate: async ({ taskId, status }) => {
      await queryClient.cancelQueries({ queryKey: ["workspace", "overview"] });
      const prev = queryClient.getQueryData<WorkspaceOverviewDto>([
        "workspace",
        "overview",
      ]);
      if (prev) {
        const nextTasks = prev.microTasks.map((t) =>
          t.id === taskId ? { ...t, status } : t
        );
        const waitingQueueTasks = nextTasks.filter(
          (t) => t.isWaitingTimeQueue && t.status !== "SELESAI"
        ).length;

        queryClient.setQueryData<WorkspaceOverviewDto>(
          ["workspace", "overview"],
          {
            ...prev,
            microTasks: nextTasks,
            counts: {
              ...prev.counts,
              waitingQueueTasks,
            },
          }
        );
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(["workspace", "overview"], ctx.prev);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
      void queryClient.invalidateQueries({ queryKey: ["bimbingan"] });
    },
  });

  const waitingChapters = overview.chapters.filter(
    (ch) => ch.status === "MENUNGGU_KOREKSI_DOSEN"
  );
  const waitingTasks = overview.microTasks.filter(
    (t) => t.isWaitingTimeQueue && t.status !== "SELESAI"
  );
  const regularTodayTasks = overview.microTasks.filter(
    (t) => !t.isWaitingTimeQueue && t.status !== "SELESAI"
  );

  const chapterMap = new Map(overview.chapters.map((c) => [c.id, c]));

  return (
    <div className="space-y-10">
      {/* Header Halaman */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink">
            Ringkasan Skripsi
          </h1>
          <p className="mt-1 text-sm text-ink-subtle">
            Progres bab, revisi dosen, dan target harian.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/riset"
            className="brutal-btn-flat inline-flex min-h-10 items-center gap-2 bg-canvas px-4 py-2 text-sm font-semibold text-ink hover:bg-surface"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>Fondasi Riset</span>
          </Link>
          <Link
            href="/bimbingan"
            className="brutal-btn-primary inline-flex min-h-10 items-center gap-2 bg-burgundy px-4 py-2 text-sm font-semibold text-on-accent hover:bg-ink hover:text-canvas"
          >
            <GitPullRequest className="h-4 w-4" aria-hidden="true" />
            <span>Kelola Bimbingan</span>
          </Link>
        </div>
      </div>

      {/* Strip Pengumuman Neo-Brutalis: Antrean Jeda Tunggu */}
      {overview.waitingQueueActive ? (
        <section
          aria-labelledby="waiting-queue-heading"
          className="brutal-panel bg-surface"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <span
                className="h-2 w-2 shrink-0 bg-status-warn"
                aria-hidden="true"
              />
              <h2
                id="waiting-queue-heading"
                className="text-sm font-bold text-ink"
              >
                Antrean Jeda Tunggu Aktif
              </h2>
              <span className="text-xs text-ink-subtle">
                ({waitingChapters.map((c) => c.title).join(", ")} sedang ditinjau dosen)
              </span>
              <Badge variant="menunggu" mono>
                {waitingTasks.length} tugas paralel
              </Badge>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/bimbingan?tab=mikro"
                className="text-xs font-bold text-burgundy underline underline-offset-4 hover:text-ink"
              >
                Atur Antrean
              </Link>
              {waitingTasks.length > 0 ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setWaitingExpanded((prev) => !prev)}
                  rightIcon={
                    waitingExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )
                  }
                >
                  {waitingExpanded ? "Ringkas" : "Buka Tugas"}
                </Button>
              ) : null}
            </div>
          </div>

          {waitingExpanded && waitingTasks.length > 0 ? (
            <div className="grid grid-cols-1 divide-y-2 divide-ink border-t-2 border-ink bg-canvas md:grid-cols-3 md:divide-x-2 md:divide-y-0">
              {waitingTasks.slice(0, 3).map((task) => {
                const linkedChapter = task.chapterId
                  ? chapterMap.get(task.chapterId)
                  : null;
                return (
                  <div
                    key={task.id}
                    className="flex flex-col justify-between gap-3 p-5"
                  >
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-ink-subtle">
                        <span className="font-semibold text-ink">
                          {MICRO_CATEGORY_LABELS[task.category] ?? task.category}
                        </span>
                        <span className="font-mono-tabular font-semibold">
                          {task.estimatedMinutes} mnt
                        </span>
                      </div>
                      <p className="text-sm font-semibold leading-snug text-ink">
                        {task.title}
                      </p>
                      {linkedChapter ? (
                        <p className="text-xs text-ink-subtle">
                          {linkedChapter.title}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2">
                      <Badge
                        variant={
                          task.status === "DIKERJAKAN" ? "kritis" : "netral"
                        }
                      >
                        {task.status === "DIKERJAKAN" ? "Dikerjakan" : "Antrean"}
                      </Badge>

                      <div className="flex items-center gap-1.5">
                        {task.status === "ANTREAN" ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              taskStatusMutation.mutate({
                                taskId: task.id,
                                status: "DIKERJAKAN",
                              })
                            }
                          >
                            Mulai
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            taskStatusMutation.mutate({
                              taskId: task.id,
                              status: "SELESAI",
                            })
                          }
                        >
                          Selesai
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Progres Bab I sampai Bab V */}
      <section aria-labelledby="chapters-progress-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="chapters-progress-heading"
            className="font-display text-2xl font-bold text-ink"
          >
            Progres & Siklus Bab
          </h2>
          <span className="font-mono-tabular text-xs font-semibold text-ink-subtle">
            Rata-rata {overview.counts.overallProgressPercent}% · Target harian{" "}
            {overview.project.dailyWordGoal} kata
          </span>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Bab</TableHead>
              <TableHead>Penyelesaian</TableHead>
              <TableHead>Jumlah Kata</TableHead>
              <TableHead>Versi</TableHead>
              <TableHead>Status Siklus</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {overview.chapters.length === 0 ? (
              <TableEmptyState
                colSpan={5}
                title="Struktur bab belum tersedia"
                description="Buka Fondasi Riset untuk memulai proyek skripsi Anda."
              />
            ) : (
              overview.chapters.map((ch) => (
                <TableRow key={ch.id}>
                  <TableCell className="font-bold whitespace-nowrap">
                    {ch.title}
                  </TableCell>
                  <TableCell className="min-w-48">
                    <div className="flex items-center gap-3">
                      <div className="h-2.5 flex-1 border-2 border-ink bg-surface overflow-hidden">
                        <div
                          className={
                            ch.status === "DISETUJUI"
                              ? "h-full bg-status-ok"
                              : "h-full bg-burgundy"
                          }
                          style={{
                            width: `${Math.min(100, Math.max(0, ch.completionPercent))}%`,
                          }}
                        />
                      </div>
                      <span className="font-mono-tabular w-10 text-right text-xs font-bold text-ink">
                        {ch.completionPercent}%
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono-tabular whitespace-nowrap text-xs">
                    {ch.wordCount.toLocaleString("id-ID")} /{" "}
                    {ch.targetWordCount.toLocaleString("id-ID")}
                  </TableCell>
                  <TableCell>
                    <Badge variant="netral" mono>
                      {ch.currentVersionLabel}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <select
                      aria-label={`Ubah status ${ch.title}`}
                      value={ch.status}
                      onChange={(e) =>
                        chapterStatusMutation.mutate({
                          chapterId: ch.id,
                          status: e.target.value as ChapterStatus,
                        })
                      }
                      className="brutal-input min-h-9 px-2.5 py-1 text-xs font-semibold text-ink cursor-pointer"
                    >
                      {CHAPTER_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </section>

      {/* Grid Utama: Tiket Revisi Prioritas & Target Mikro Harian */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <Card surface="canvas" className="lg:col-span-7 flex flex-col">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Tiket Revisi Prioritas</CardTitle>
              <Badge variant="kritis" mono>
                {overview.priorityTickets.length} aktif
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="flex-1 p-0 sm:p-0">
            {overview.priorityTickets.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <p className="font-display text-base font-bold text-ink">
                  Tidak ada tiket revisi terbuka
                </p>
                <p className="mt-1 text-xs text-ink-subtle">
                  Konversi catatan dosen di halaman Bimbingan saat sesi selesai.
                </p>
              </div>
            ) : (
              <div className="divide-y-2 divide-ink">
                {overview.priorityTickets.slice(0, 5).map((ticket) => {
                  const ch = chapterMap.get(ticket.chapterId);
                  return (
                    <div
                      key={ticket.id}
                      className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-7"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="draf">{ch?.title ?? "Bab"}</Badge>
                          <Badge
                            variant={
                              ticket.status === "DIKERJAKAN"
                                ? "kritis"
                                : "menunggu"
                            }
                          >
                            {ticket.status === "DIKERJAKAN"
                              ? "Dikerjakan"
                              : "Terbuka"}
                          </Badge>
                        </div>
                        <p className="text-sm font-semibold leading-snug text-ink">
                          {ticket.actionableInstruction}
                        </p>
                        <p className="text-xs text-ink-subtle">
                          &ldquo;{ticket.sourceFeedbackLine}&rdquo;
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                        {ticket.status === "TERBUKA" ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              ticketStatusMutation.mutate({
                                ticketId: ticket.id,
                                status: "DIKERJAKAN",
                              })
                            }
                          >
                            Kerjakan
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            ticketStatusMutation.mutate({
                              ticketId: ticket.id,
                              status: "SELESAI",
                            })
                          }
                        >
                          Selesai
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>

          <CardFooter>
            <span className="text-xs text-ink-subtle">
              Menampilkan maks. 5 tiket teratas
            </span>
            <Link
              href="/bimbingan?tab=tiket"
              className="text-xs font-bold text-burgundy underline underline-offset-4 hover:text-ink"
            >
              Buka semua tiket
            </Link>
          </CardFooter>
        </Card>

        <Card surface="canvas" className="lg:col-span-5 flex flex-col">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Target Mikro Harian</CardTitle>
              <Badge variant="netral" mono>
                {regularTodayTasks.length} antrean
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="flex-1 p-0 sm:p-0">
            {regularTodayTasks.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <p className="font-display text-base font-bold text-ink">
                  Target mikro hari ini tuntas
                </p>
                <p className="mt-1 text-xs text-ink-subtle">
                  Tambahkan sesi kerja singkat berikutnya di halaman Bimbingan.
                </p>
              </div>
            ) : (
              <div className="divide-y-2 divide-ink">
                {regularTodayTasks.slice(0, 5).map((task) => (
                  <div
                    key={task.id}
                    className="flex items-start justify-between gap-4 px-6 py-4 sm:px-7"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold leading-snug text-ink">
                        {task.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-2.5 text-xs text-ink-subtle">
                        <span className="font-medium text-ink">
                          {MICRO_CATEGORY_LABELS[task.category] ?? task.category}
                        </span>
                        <span className="font-mono-tabular inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {task.estimatedMinutes} mnt
                        </span>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        taskStatusMutation.mutate({
                          taskId: task.id,
                          status: "SELESAI",
                        })
                      }
                    >
                      Selesai
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>

          <CardFooter>
            <span className="text-xs text-ink-subtle">20 sampai 45 menit per sesi</span>
            <Link
              href="/bimbingan?tab=mikro"
              className="text-xs font-bold text-burgundy underline underline-offset-4 hover:text-ink"
            >
              Kelola target mikro
            </Link>
          </CardFooter>
        </Card>
      </div>

      {/* Strip Ringkasan Lintas-Modul: Ritme & Bujet */}
      <section
        aria-labelledby="ritme-budget-summary-heading"
        className="brutal-panel bg-surface grid grid-cols-1 divide-y-2 divide-ink lg:grid-cols-12 lg:divide-x-2 lg:divide-y-0"
      >
        <div className="lg:col-span-5 p-6 flex flex-col justify-center gap-2">
          <h2
            id="ritme-budget-summary-heading"
            className="font-display text-lg font-bold text-ink"
          >
            Ritme & Konsistensi
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge
              variant={
                overview.rhythmAndBudget.checkedInToday
                  ? "selesai"
                  : "menunggu"
              }
            >
              {overview.rhythmAndBudget.checkedInToday
                ? "Sudah Check-in"
                : "Belum Check-in"}
            </Badge>
            <Badge variant="kritis" mono>
              Streak {overview.rhythmAndBudget.weeklyStreakDays}/7 hari
            </Badge>
            <span className="font-mono-tabular font-semibold text-ink-subtle">
              {overview.rhythmAndBudget.todayFocusMinutes} mnt hari ini
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 p-6 flex flex-col justify-center gap-2 bg-canvas">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-bold text-ink">Realisasi Bujet</span>
            <span className="font-mono-tabular font-bold text-ink">
              Rp {overview.rhythmAndBudget.totalSpentIdr.toLocaleString("id-ID")}{" "}
              / Rp{" "}
              {overview.rhythmAndBudget.totalBudgetCapIdr.toLocaleString(
                "id-ID"
              )}{" "}
              ({overview.rhythmAndBudget.budgetUsedPercent}%)
            </span>
          </div>
          <div className="h-2.5 w-full border-2 border-ink bg-surface">
            <div
              className={
                overview.rhythmAndBudget.budgetUsedPercent > 100
                  ? "h-full bg-burgundy"
                  : overview.rhythmAndBudget.budgetUsedPercent >= 80
                    ? "h-full bg-status-warn"
                    : "h-full bg-status-ok"
              }
              style={{
                width: `${Math.min(
                  100,
                  Math.max(0, overview.rhythmAndBudget.budgetUsedPercent)
                )}%`,
              }}
            />
          </div>
        </div>

        <div className="lg:col-span-2 p-6 flex items-center justify-start lg:justify-center">
          <Link
            href="/ritme"
            className="brutal-btn-flat inline-flex min-h-9 w-full items-center justify-center bg-canvas px-4 py-2 text-xs font-semibold text-ink hover:bg-ink hover:text-canvas"
          >
            Buka Ritme
          </Link>
        </div>
      </section>
    </div>
  );
}
