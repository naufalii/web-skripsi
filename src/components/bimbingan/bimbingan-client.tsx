"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ClipboardCopy,
  Clock,
  GitPullRequest,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Modal,
  SelectField,
  Table,
  TableBody,
  TableCell,
  TableEmptyState,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@/components/ui";
import type { SupervisionAgendaItem } from "@/db/schema";
import { api } from "@/lib/rpc";
import type {
  BimbinganWorkspaceDto,
  ChapterStatus,
  MicroTaskCategory,
  MicroTaskStatus,
  RevisionTicketStatus,
  SerializedMicroTask,
  SerializedRevisionTicket,
  SerializedSupervisionLog,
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

const MICRO_CATEGORY_OPTIONS: readonly {
  value: MicroTaskCategory;
  label: string;
}[] = [
  { value: "IMPLEMENTASI_KODE", label: "Implementasi Kode" },
  { value: "OLAH_DATA", label: "Olah Data & Eksperimen" },
  { value: "PENULISAN", label: "Penulisan Naskah" },
  { value: "PUSTAKA", label: "Sintesis Pustaka" },
  { value: "REVISI_DOSEN", label: "Perbaikan Revisi Dosen" },
  { value: "ADMINISTRASI", label: "Administrasi Sidang" },
];

export function BimbinganClient({
  initialData,
  initialTab = "log",
  initialAction,
}: {
  initialData: BimbinganWorkspaceDto;
  initialTab?: string;
  initialAction?: string;
}) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState(
    ["siklus", "log", "tiket", "mikro"].includes(initialTab)
      ? initialTab
      : "log"
  );

  useEffect(() => {
    if (["siklus", "log", "tiket", "mikro"].includes(initialTab)) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const bimbinganQuery = useQuery({
    queryKey: ["bimbingan"],
    queryFn: async () => {
      const res = await api.api.bimbingan.$get();
      if (!res.ok) {
        throw new Error("Gagal memuat data Modul Bimbingan.");
      }
      return res.json();
    },
    initialData,
  });

  const data = bimbinganQuery.data;

  const chapterMap = useMemo(
    () => new Map(data.chapters.map((c) => [c.id, c])),
    [data.chapters]
  );
  const supervisorMap = useMemo(
    () => new Map(data.supervisors.map((s) => [s.id, s])),
    [data.supervisors]
  );
  const snapshotMap = useMemo(
    () => new Map(data.snapshots.map((sn) => [sn.id, sn])),
    [data.snapshots]
  );

  const waitingChapters = data.chapters.filter(
    (c) => c.status === "MENUNGGU_KOREKSI_DOSEN"
  );
  const isWaitingQueueTriggered = waitingChapters.length > 0;

  // --- 1. Mutasi Status Siklus Bab ---
  const chapterStatusMutation = useMutation({
    mutationFn: async ({
      chapterId,
      status,
      completionPercent,
    }: {
      chapterId: string;
      status: ChapterStatus;
      completionPercent?: number;
    }) => {
      const res = await api.api.bimbingan.chapters[":id"].status.$patch({
        param: { id: chapterId },
        json: { status, completionPercent },
      });
      if (!res.ok) throw new Error("Gagal memperbarui siklus bab.");
      return res.json();
    },
    onMutate: async ({ chapterId, status, completionPercent }) => {
      await queryClient.cancelQueries({ queryKey: ["bimbingan"] });
      const prev = queryClient.getQueryData<BimbinganWorkspaceDto>([
        "bimbingan",
      ]);
      if (prev) {
        queryClient.setQueryData<BimbinganWorkspaceDto>(["bimbingan"], {
          ...prev,
          chapters: prev.chapters.map((ch) =>
            ch.id === chapterId
              ? {
                  ...ch,
                  status,
                  completionPercent:
                    completionPercent ??
                    (status === "DISETUJUI" ? 100 : ch.completionPercent),
                }
              : ch
          ),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["bimbingan"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["bimbingan"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  // --- 2. Pre-Meeting Agenda Builder & Log Bimbingan ---
  const defaultChapterId = data.chapters[1]?.id ?? data.chapters[0]?.id ?? "";
  const [logChapterId, setLogChapterId] = useState(defaultChapterId);
  const [logSupervisorId, setLogSupervisorId] = useState(
    data.supervisors[0]?.id ?? ""
  );
  const [logDate, setLogDate] = useState(new Date().toISOString().slice(0, 10));
  const [agendaItems, setAgendaItems] = useState<SupervisionAgendaItem[]>([
    {
      id: "ag-init",
      blocker: "",
      proposedSolution: "",
    },
  ]);
  const [supervisorNotes, setSupervisorNotes] = useState("");
  const [nextActionSummary, setNextActionSummary] = useState("");
  const [copiedAgendaBanner, setCopiedAgendaBanner] = useState(false);

  const selectedLogChapter = chapterMap.get(logChapterId);
  const latestChapterSnapshot = useMemo(
    () => data.snapshots.find((s) => s.chapterId === logChapterId) ?? null,
    [data.snapshots, logChapterId]
  );

  const formattedAgendaPreview = useMemo(() => {
    const sup = supervisorMap.get(logSupervisorId);
    const versionTag =
      latestChapterSnapshot?.versionLabel ??
      selectedLogChapter?.currentVersionLabel ??
      "-";
    const activeItems = agendaItems.filter(
      (i) => i.blocker.trim() || i.proposedSolution.trim()
    );

    const lines = [
      `Yth. ${sup?.fullName ?? "Bapak/Ibu Dosen Pembimbing"},`,
      `Berikut agenda bimbingan untuk ${selectedLogChapter?.title ?? "Skripsi"} (Versi Draf: ${versionTag}, Progres: ${selectedLogChapter?.completionPercent ?? 0}%):`,
      "",
    ];

    if (activeItems.length === 0) {
      lines.push(
        "1. Kendala: [Belum diisi]",
        "   Opsi Solusi Mahasiswa: [Belum diisi]"
      );
    } else {
      activeItems.forEach((item, idx) => {
        lines.push(`${idx + 1}. Kendala: ${item.blocker || "-"}`);
        lines.push(`   Opsi Solusi Mahasiswa: ${item.proposedSolution || "-"}`);
      });
    }

    lines.push("", "Mohon arahan Bapak/Ibu pada sesi bimbingan. Terima kasih.");
    return lines.join("\n");
  }, [
    agendaItems,
    latestChapterSnapshot?.versionLabel,
    logSupervisorId,
    selectedLogChapter,
    supervisorMap,
  ]);

  const handleCopyAgenda = async () => {
    await navigator.clipboard.writeText(formattedAgendaPreview);
    setCopiedAgendaBanner(true);
    window.setTimeout(() => setCopiedAgendaBanner(false), 2500);
  };

  const createLogMutation = useMutation({
    mutationFn: async () => {
      const cleanAgenda = agendaItems
        .filter((i) => i.blocker.trim() && i.proposedSolution.trim())
        .map((i) => ({
          ...i,
          linkedVersionLabel:
            latestChapterSnapshot?.versionLabel ??
            selectedLogChapter?.currentVersionLabel,
        }));

      const res = await api.api.bimbingan.logs.$post({
        json: {
          supervisorId: logSupervisorId || null,
          chapterId: logChapterId || null,
          snapshotId: latestChapterSnapshot?.id ?? null,
          meetingDate: new Date(logDate).toISOString(),
          agendaItems: cleanAgenda,
          supervisorNotes: supervisorNotes.trim(),
          nextActionSummary: nextActionSummary.trim() || null,
        },
      });
      if (!res.ok) throw new Error("Gagal menyimpan log bimbingan.");
      return res.json();
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["bimbingan"] });
      const prev = queryClient.getQueryData<BimbinganWorkspaceDto>([
        "bimbingan",
      ]);
      if (prev) {
        const optimisticLog: SerializedSupervisionLog = {
          id: `temp-log-${Date.now()}`,
          projectId: prev.projectId,
          supervisorId: logSupervisorId || null,
          chapterId: logChapterId || null,
          snapshotId: latestChapterSnapshot?.id ?? null,
          meetingDate: new Date(logDate).toISOString(),
          agendaItems: agendaItems.filter(
            (i) => i.blocker.trim() && i.proposedSolution.trim()
          ),
          supervisorNotes: supervisorNotes.trim(),
          nextActionSummary: nextActionSummary.trim() || null,
          createdAt: new Date().toISOString(),
        };
        queryClient.setQueryData<BimbinganWorkspaceDto>(["bimbingan"], {
          ...prev,
          logs: [optimisticLog, ...prev.logs],
        });
      }
      setSupervisorNotes("");
      setNextActionSummary("");
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["bimbingan"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["bimbingan"] });
    },
  });

  const deleteLogMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.bimbingan.logs[":id"].$delete({
        param: { id },
      });
      if (!res.ok) throw new Error("Gagal menghapus log.");
      return res.json();
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["bimbingan"] });
      const prev = queryClient.getQueryData<BimbinganWorkspaceDto>([
        "bimbingan",
      ]);
      if (prev) {
        queryClient.setQueryData<BimbinganWorkspaceDto>(["bimbingan"], {
          ...prev,
          logs: prev.logs.filter((l) => l.id !== id),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["bimbingan"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["bimbingan"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  // --- 3. Konversi 1-Klik & Papan Tiket Revisi ---
  const [ticketModalOpen, setTicketModalOpen] = useState(
    initialAction === "tiket-baru"
  );
  const [newTicketChapterId, setNewTicketChapterId] = useState(defaultChapterId);
  const [newTicketFeedback, setNewTicketFeedback] = useState("");
  const [newTicketInstruction, setNewTicketInstruction] = useState("");
  const [filterChapterId, setFilterChapterId] = useState("SEMUA");
  const [filterTicketStatus, setFilterTicketStatus] = useState("SEMUA");

  const createTicketMutation = useMutation({
    mutationFn: async (payload: {
      supervisionLogId?: string;
      chapterId: string;
      snapshotId?: string | null;
      sourceFeedbackLine: string;
      actionableInstruction: string;
    }) => {
      const res = await api.api.bimbingan.tickets.$post({
        json: payload,
      });
      if (!res.ok) throw new Error("Gagal membuat tiket revisi.");
      return res.json();
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ["bimbingan"] });
      const prev = queryClient.getQueryData<BimbinganWorkspaceDto>([
        "bimbingan",
      ]);
      if (prev) {
        const optimisticTicket: SerializedRevisionTicket = {
          id: `temp-tk-${Date.now()}`,
          supervisionLogId: payload.supervisionLogId ?? "",
          chapterId: payload.chapterId,
          snapshotId: payload.snapshotId ?? null,
          sourceFeedbackLine: payload.sourceFeedbackLine,
          actionableInstruction: payload.actionableInstruction,
          status: "TERBUKA",
          priorityOrder: 1,
          resolvedAt: null,
          createdAt: new Date().toISOString(),
        };
        queryClient.setQueryData<BimbinganWorkspaceDto>(["bimbingan"], {
          ...prev,
          tickets: [optimisticTicket, ...prev.tickets],
        });
      }
      setTicketModalOpen(false);
      setNewTicketFeedback("");
      setNewTicketInstruction("");
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["bimbingan"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["bimbingan"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  const updateTicketStatusMutation = useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: RevisionTicketStatus;
    }) => {
      const res = await api.api.bimbingan.tickets[":id"].$patch({
        param: { id },
        json: { status },
      });
      if (!res.ok) throw new Error("Gagal memperbarui tiket.");
      return res.json();
    },
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: ["bimbingan"] });
      const prev = queryClient.getQueryData<BimbinganWorkspaceDto>([
        "bimbingan",
      ]);
      if (prev) {
        queryClient.setQueryData<BimbinganWorkspaceDto>(["bimbingan"], {
          ...prev,
          tickets: prev.tickets.map((t) =>
            t.id === id ? { ...t, status } : t
          ),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["bimbingan"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["bimbingan"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  const deleteTicketMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.bimbingan.tickets[":id"].$delete({
        param: { id },
      });
      if (!res.ok) throw new Error("Gagal menghapus tiket.");
      return res.json();
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["bimbingan"] });
      const prev = queryClient.getQueryData<BimbinganWorkspaceDto>([
        "bimbingan",
      ]);
      if (prev) {
        queryClient.setQueryData<BimbinganWorkspaceDto>(["bimbingan"], {
          ...prev,
          tickets: prev.tickets.filter((t) => t.id !== id),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["bimbingan"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["bimbingan"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  const filteredTickets = useMemo(() => {
    return data.tickets.filter((t) => {
      if (filterChapterId !== "SEMUA" && t.chapterId !== filterChapterId) {
        return false;
      }
      if (filterTicketStatus !== "SEMUA" && t.status !== filterTicketStatus) {
        return false;
      }
      return true;
    });
  }, [data.tickets, filterChapterId, filterTicketStatus]);

  // --- 4. Target Mikro Harian & Antrean Tugas Jeda Tunggu ---
  const [taskModalOpen, setTaskModalOpen] = useState(
    initialAction === "target-baru"
  );

  useEffect(() => {
    if (initialAction === "tiket-baru") {
      setTicketModalOpen(true);
    } else if (initialAction === "target-baru") {
      setTaskModalOpen(true);
    }
  }, [initialAction]);

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskChapterId, setNewTaskChapterId] = useState(defaultChapterId);
  const [newTaskCategory, setNewTaskCategory] =
    useState<MicroTaskCategory>("IMPLEMENTASI_KODE");
  const [newTaskMinutes, setNewTaskMinutes] = useState(30);
  const [newTaskWaitingQueue, setNewTaskWaitingQueue] = useState(
    isWaitingQueueTriggered
  );

  const createMicroTaskMutation = useMutation({
    mutationFn: async () => {
      const res = await api.api.bimbingan["micro-tasks"].$post({
        json: {
          chapterId: newTaskChapterId || null,
          title: newTaskTitle.trim(),
          category: newTaskCategory,
          estimatedMinutes: Number(newTaskMinutes) || 30,
          isWaitingTimeQueue: newTaskWaitingQueue,
        },
      });
      if (!res.ok) throw new Error("Gagal menambah target mikro.");
      return res.json();
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["bimbingan"] });
      const prev = queryClient.getQueryData<BimbinganWorkspaceDto>([
        "bimbingan",
      ]);
      if (prev) {
        const optimisticTask: SerializedMicroTask = {
          id: `temp-mt-${Date.now()}`,
          projectId: prev.projectId,
          chapterId: newTaskChapterId || null,
          blockedByChapterId: null,
          title: newTaskTitle.trim(),
          category: newTaskCategory,
          estimatedMinutes: Number(newTaskMinutes) || 30,
          status: "ANTREAN",
          isWaitingTimeQueue: newTaskWaitingQueue,
          sortOrder: prev.microTasks.length + 1,
          completedAt: null,
          createdAt: new Date().toISOString(),
        };
        queryClient.setQueryData<BimbinganWorkspaceDto>(["bimbingan"], {
          ...prev,
          microTasks: [optimisticTask, ...prev.microTasks],
        });
      }
      setTaskModalOpen(false);
      setNewTaskTitle("");
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["bimbingan"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["bimbingan"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  const updateMicroTaskMutation = useMutation({
    mutationFn: async ({
      id,
      status,
      isWaitingTimeQueue,
    }: {
      id: string;
      status?: MicroTaskStatus;
      isWaitingTimeQueue?: boolean;
    }) => {
      const res = await api.api.bimbingan["micro-tasks"][":id"].$patch({
        param: { id },
        json: { status, isWaitingTimeQueue },
      });
      if (!res.ok) throw new Error("Gagal mengubah target mikro.");
      return res.json();
    },
    onMutate: async ({ id, status, isWaitingTimeQueue }) => {
      await queryClient.cancelQueries({ queryKey: ["bimbingan"] });
      const prev = queryClient.getQueryData<BimbinganWorkspaceDto>([
        "bimbingan",
      ]);
      if (prev) {
        queryClient.setQueryData<BimbinganWorkspaceDto>(["bimbingan"], {
          ...prev,
          microTasks: prev.microTasks.map((t) =>
            t.id === id
              ? {
                  ...t,
                  ...(status !== undefined ? { status } : {}),
                  ...(isWaitingTimeQueue !== undefined
                    ? { isWaitingTimeQueue }
                    : {}),
                }
              : t
          ),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["bimbingan"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["bimbingan"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  const deleteMicroTaskMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.bimbingan["micro-tasks"][":id"].$delete({
        param: { id },
      });
      if (!res.ok) throw new Error("Gagal menghapus target mikro.");
      return res.json();
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["bimbingan"] });
      const prev = queryClient.getQueryData<BimbinganWorkspaceDto>([
        "bimbingan",
      ]);
      if (prev) {
        queryClient.setQueryData<BimbinganWorkspaceDto>(["bimbingan"], {
          ...prev,
          microTasks: prev.microTasks.filter((t) => t.id !== id),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["bimbingan"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["bimbingan"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  const waitingTasks = data.microTasks.filter((t) => t.isWaitingTimeQueue);
  const activeWaitingTasksCount = waitingTasks.filter(
    (t) => t.status !== "SELESAI"
  ).length;
  const dailyMicroTasks = data.microTasks.filter((t) => !t.isWaitingTimeQueue);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink">
            Bimbingan & Progres
          </h1>
          <p className="mt-1 text-sm text-ink-subtle">
            Agenda pertemuan, tiket revisi, dan antrean kerja paralel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setTaskModalOpen(true)}
            leftIcon={<Clock className="h-4 w-4" />}
          >
            Tambah Target Mikro
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setTicketModalOpen(true)}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Buat Tiket Revisi
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList ariaLabel="Sub-modul Manajemen Waktu dan Bimbingan">
          <TabsTrigger value="log">
            Log Bimbingan ({data.logs.length})
          </TabsTrigger>
          <TabsTrigger value="tiket">
            Tiket Revisi (
            {data.tickets.filter((t) => t.status !== "SELESAI").length})
          </TabsTrigger>
          <TabsTrigger value="mikro">
            <span>Target Mikro & Jeda Tunggu</span>
            {isWaitingQueueTriggered ? (
              <span className="inline-flex items-center gap-1 border border-current px-1.5 py-0.5 font-mono-tabular text-[11px] font-bold leading-none">
                <span
                  className="h-1.5 w-1.5 bg-status-warn"
                  aria-hidden="true"
                />
                <span>{activeWaitingTasksCount} aktif</span>
              </span>
            ) : (
              <span className="font-mono-tabular text-xs">
                ({data.microTasks.length})
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="siklus">Siklus Bab</TabsTrigger>
        </TabsList>

        {/* TAB LOG BIMBINGAN & PRE-MEETING AGENDA BUILDER */}
        <TabsContent value="log">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <Card surface="canvas" className="lg:col-span-5">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>Penyusun Agenda</CardTitle>
                  <Badge variant="netral" mono>
                    {latestChapterSnapshot?.versionLabel ??
                      selectedLogChapter?.currentVersionLabel ??
                      "Draf"}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="flex flex-col gap-4">
                {/* Dropdown Bab w-full agar judul bab tidak pernah terpotong */}
                <SelectField
                  label="Bab yang Dibahas"
                  value={logChapterId}
                  onChange={(e) => setLogChapterId(e.target.value)}
                  options={data.chapters.map((ch) => ({
                    value: ch.id,
                    label: ch.title,
                  }))}
                  className="w-full"
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Tanggal Pertemuan"
                    type="date"
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                    className="font-mono-tabular"
                  />
                  {data.supervisors.length > 0 ? (
                    <SelectField
                      label="Dosen Pembimbing"
                      value={logSupervisorId}
                      onChange={(e) => setLogSupervisorId(e.target.value)}
                      options={data.supervisors.map((s) => ({
                        value: s.id,
                        label: `${s.roleLabel} · ${s.fullName}`,
                      }))}
                    />
                  ) : null}
                </div>

                {/* Daftar Kendala & Opsi Solusi tanpa kotak bersarang */}
                <div className="space-y-3 border-t-2 border-ink pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-ink">
                      Kendala & Opsi Solusi
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setAgendaItems((prev) => [
                          ...prev,
                          {
                            id: `ag-${Date.now()}`,
                            blocker: "",
                            proposedSolution: "",
                          },
                        ])
                      }
                      leftIcon={<Plus className="h-3.5 w-3.5" />}
                    >
                      Tambah Poin
                    </Button>
                  </div>

                  <div className="divide-y-2 divide-ink border-y-2 border-ink">
                    {agendaItems.map((item, idx) => (
                      <div key={item.id} className="space-y-3 py-3.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono-tabular text-xs font-bold text-ink">
                            Poin #{idx + 1}
                          </span>
                          {agendaItems.length > 1 ? (
                            <button
                              type="button"
                              onClick={() =>
                                setAgendaItems((prev) =>
                                  prev.filter((x) => x.id !== item.id)
                                )
                              }
                              aria-label={`Hapus poin agenda ${idx + 1}`}
                              className="p-1 text-ink-subtle hover:text-burgundy cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>
                        <Input
                          label="Kendala"
                          value={item.blocker}
                          onChange={(e) =>
                            setAgendaItems((prev) =>
                              prev.map((x) =>
                                x.id === item.id
                                  ? { ...x, blocker: e.target.value }
                                  : x
                              )
                            )
                          }
                          placeholder="Contoh: Variansi latensi tinggi pada cold start"
                        />
                        <Input
                          label="Usulan Solusi"
                          value={item.proposedSolution}
                          onChange={(e) =>
                            setAgendaItems((prev) =>
                              prev.map((x) =>
                                x.id === item.id
                                  ? { ...x, proposedSolution: e.target.value }
                                  : x
                              )
                            )
                          }
                          placeholder="Contoh: Menambah 20 iterasi warm-up terpisah"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Pratinjau Pesan Agenda */}
                <div className="bg-surface p-4 border-y-2 border-ink">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold text-ink">
                      Pesan Siap Kirim
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCopyAgenda}
                      leftIcon={<ClipboardCopy className="h-3.5 w-3.5" />}
                    >
                      {copiedAgendaBanner ? "Tersalin" : "Salin Pesan"}
                    </Button>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-ink-subtle">
                    {formattedAgendaPreview}
                  </pre>
                </div>

                <Textarea
                  label="Catatan Dosen (Satu poin per baris)"
                  required
                  rows={4}
                  value={supervisorNotes}
                  onChange={(e) => setSupervisorNotes(e.target.value)}
                  placeholder="Tulis setiap arahan dosen di baris baru untuk konversi 1-klik ke Tiket Revisi..."
                />

                <Input
                  label="Tindak Lanjut Utama"
                  value={nextActionSummary}
                  onChange={(e) => setNextActionSummary(e.target.value)}
                  placeholder="Contoh: Serahkan revisi Bab III pekan depan"
                />
              </CardContent>

              <CardFooter>
                <Button
                  variant="primary"
                  disabled={!supervisorNotes.trim()}
                  isLoading={createLogMutation.isPending}
                  onClick={() => createLogMutation.mutate()}
                  className="w-full"
                >
                  Simpan Log Bimbingan
                </Button>
              </CardFooter>
            </Card>

            {/* Daftar Riwayat Log Bimbingan */}
            <div className="lg:col-span-7 space-y-6">
              <h2 className="font-display text-2xl font-bold text-ink">
                Riwayat Pertemuan Bimbingan
              </h2>

              {data.logs.length === 0 ? (
                <Card surface="canvas" padded>
                  <p className="font-display text-base font-bold text-ink">
                    Belum ada riwayat pertemuan bimbingan
                  </p>
                  <p className="mt-1 text-xs text-ink-subtle">
                    Catat diskusi bersama pembimbing melalui formulir di samping.
                  </p>
                </Card>
              ) : (
                data.logs.map((log) => {
                  const ch = log.chapterId
                    ? chapterMap.get(log.chapterId)
                    : null;
                  const sup = log.supervisorId
                    ? supervisorMap.get(log.supervisorId)
                    : null;
                  const snap = log.snapshotId
                    ? snapshotMap.get(log.snapshotId)
                    : null;
                  const feedbackLines = log.supervisorNotes
                    .split(/\r?\n/)
                    .map((line) => line.trim())
                    .filter(Boolean);

                  return (
                    <Card key={log.id} surface="canvas">
                      <CardHeader>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-tabular text-xs font-bold text-ink">
                              {new Date(log.meetingDate).toLocaleDateString(
                                "id-ID",
                                {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                }
                              )}
                            </span>
                            {ch ? <Badge variant="kritis">{ch.title}</Badge> : null}
                            {snap ? (
                              <Badge variant="netral" mono>
                                {snap.versionLabel}
                              </Badge>
                            ) : null}
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteLogMutation.mutate(log.id)}
                            aria-label="Hapus catatan bimbingan"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                        {sup ? (
                          <CardDescription>
                            {sup.fullName} ({sup.roleLabel})
                          </CardDescription>
                        ) : null}
                      </CardHeader>

                      <CardContent className="p-0 sm:p-0 divide-y-2 divide-ink">
                        {log.agendaItems.length > 0 ? (
                          <div className="bg-surface px-6 py-4 sm:px-7">
                            <p className="text-xs font-bold text-ink">
                              Agenda Mahasiswa
                            </p>
                            <ul className="mt-2 space-y-2 text-xs">
                              {log.agendaItems.map((ag) => (
                                <li key={ag.id} className="space-y-0.5">
                                  <p className="font-semibold text-ink">
                                    Kendala: {ag.blocker}
                                  </p>
                                  <p className="text-ink-subtle">
                                    Solusi: {ag.proposedSolution}
                                  </p>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}

                        <div className="divide-y divide-ink/20">
                          {feedbackLines.map((line, lineIdx) => {
                            const existingTicket = data.tickets.find(
                              (t) =>
                                t.supervisionLogId === log.id &&
                                t.sourceFeedbackLine === line
                            );

                            return (
                              <div
                                key={`${log.id}-line-${lineIdx}`}
                                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7"
                              >
                                <p className="text-sm leading-relaxed text-ink">
                                  {line}
                                </p>
                                {existingTicket ? (
                                  <Badge
                                    variant={
                                      existingTicket.status === "SELESAI"
                                        ? "selesai"
                                        : "menunggu"
                                    }
                                    className="shrink-0"
                                  >
                                    {existingTicket.status === "SELESAI"
                                      ? "Tiket Selesai"
                                      : "Sudah Jadi Tiket"}
                                  </Badge>
                                ) : (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={!log.chapterId && !defaultChapterId}
                                    onClick={() =>
                                      createTicketMutation.mutate({
                                        supervisionLogId: log.id,
                                        chapterId:
                                          log.chapterId ?? defaultChapterId,
                                        snapshotId: log.snapshotId,
                                        sourceFeedbackLine: line,
                                        actionableInstruction: line,
                                      })
                                    }
                                    leftIcon={
                                      <GitPullRequest className="h-3.5 w-3.5" />
                                    }
                                    className="shrink-0"
                                  >
                                    Jadikan Tiket
                                  </Button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </CardContent>

                      {log.nextActionSummary ? (
                        <CardFooter>
                          <span className="text-xs text-ink-subtle">
                            Tindak lanjut: {log.nextActionSummary}
                          </span>
                        </CardFooter>
                      ) : null}
                    </Card>
                  );
                })
              )}
            </div>
          </div>
        </TabsContent>

        {/* TAB PAPAN / TABEL TIKET REVISI */}
        <TabsContent value="tiket">
          <div className="space-y-5">
            <div className="brutal-panel bg-surface p-4 flex flex-wrap items-end justify-between gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 min-w-72">
                <SelectField
                  label="Bab"
                  value={filterChapterId}
                  onChange={(e) => setFilterChapterId(e.target.value)}
                  options={[
                    { value: "SEMUA", label: "Semua Bab" },
                    ...data.chapters.map((c) => ({
                      value: c.id,
                      label: c.title,
                    })),
                  ]}
                />
                <SelectField
                  label="Status"
                  value={filterTicketStatus}
                  onChange={(e) => setFilterTicketStatus(e.target.value)}
                  options={[
                    { value: "SEMUA", label: "Semua Status" },
                    { value: "TERBUKA", label: "Terbuka" },
                    { value: "DIKERJAKAN", label: "Dikerjakan" },
                    { value: "SELESAI", label: "Selesai" },
                  ]}
                />
              </div>

              <Button
                variant="primary"
                size="sm"
                onClick={() => setTicketModalOpen(true)}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Tambah Tiket Revisi
              </Button>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bab & Versi</TableHead>
                  <TableHead>Instruksi Perbaikan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTickets.length === 0 ? (
                  <TableEmptyState
                    colSpan={4}
                    title="Tidak ada tiket revisi pada filter ini"
                    description="Ubah filter di atas atau konversi catatan dosen dari tab Log Bimbingan."
                  />
                ) : (
                  filteredTickets.map((ticket) => {
                    const ch = chapterMap.get(ticket.chapterId);
                    const snap = ticket.snapshotId
                      ? snapshotMap.get(ticket.snapshotId)
                      : null;

                    return (
                      <TableRow key={ticket.id}>
                        <TableCell className="whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1.5">
                            <span className="font-bold text-ink">
                              {ch?.title ?? "Bab"}
                            </span>
                            {snap ? (
                              <Badge variant="netral" mono>
                                {snap.versionLabel}
                              </Badge>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-xl">
                          <p className="font-semibold text-ink">
                            {ticket.actionableInstruction}
                          </p>
                          <p className="mt-1 text-xs text-ink-subtle">
                            &ldquo;{ticket.sourceFeedbackLine}&rdquo;
                          </p>
                        </TableCell>
                        <TableCell>
                          {ticket.status === "SELESAI" ? (
                            <Badge variant="selesai">Selesai</Badge>
                          ) : ticket.status === "DIKERJAKAN" ? (
                            <Badge variant="kritis">Dikerjakan</Badge>
                          ) : (
                            <Badge variant="menunggu">Terbuka</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {ticket.status !== "TERBUKA" ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  updateTicketStatusMutation.mutate({
                                    id: ticket.id,
                                    status: "TERBUKA",
                                  })
                                }
                              >
                                Buka Ulang
                              </Button>
                            ) : null}
                            {ticket.status !== "DIKERJAKAN" ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  updateTicketStatusMutation.mutate({
                                    id: ticket.id,
                                    status: "DIKERJAKAN",
                                  })
                                }
                              >
                                Kerjakan
                              </Button>
                            ) : null}
                            {ticket.status !== "SELESAI" ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  updateTicketStatusMutation.mutate({
                                    id: ticket.id,
                                    status: "SELESAI",
                                  })
                                }
                              >
                                Selesai
                              </Button>
                            ) : null}
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() =>
                                deleteTicketMutation.mutate(ticket.id)
                              }
                              aria-label="Hapus tiket revisi"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* TAB TARGET MIKRO & ANTREAN JEDA TUNGGU */}
        <TabsContent value="mikro">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <Card surface="canvas" className="lg:col-span-6">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>Antrean Jeda Tunggu</CardTitle>
                  <Badge
                    variant={isWaitingQueueTriggered ? "menunggu" : "draf"}
                  >
                    {isWaitingQueueTriggered ? "Aktif Diprioritaskan" : "Siaga"}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="p-0 sm:p-0">
                {waitingTasks.length === 0 ? (
                  <div className="px-6 py-10 text-center">
                    <p className="font-display text-base font-bold text-ink">
                      Antrean jeda tunggu kosong
                    </p>
                    <p className="mt-1 text-xs text-ink-subtle">
                      Siapkan 2 sampai 3 tugas paralel untuk dikerjakan saat
                      menunggu koreksi dosen.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y-2 divide-ink">
                    {waitingTasks.map((task) => {
                      const ch = task.chapterId
                        ? chapterMap.get(task.chapterId)
                        : null;
                      return (
                        <div
                          key={task.id}
                          className="space-y-3 px-6 py-4 sm:px-7"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {ch ? <Badge variant="draf">{ch.title}</Badge> : null}
                              <span className="font-mono-tabular text-xs font-semibold text-ink-subtle">
                                {task.estimatedMinutes} mnt
                              </span>
                            </div>
                            {task.status === "SELESAI" ? (
                              <Badge variant="selesai">Selesai</Badge>
                            ) : task.status === "DIKERJAKAN" ? (
                              <Badge variant="kritis">Dikerjakan</Badge>
                            ) : (
                              <Badge variant="netral">Antrean</Badge>
                            )}
                          </div>

                          <p className="text-sm font-semibold text-ink">
                            {task.title}
                          </p>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                updateMicroTaskMutation.mutate({
                                  id: task.id,
                                  isWaitingTimeQueue: false,
                                })
                              }
                            >
                              Pindah ke Harian
                            </Button>

                            <div className="flex items-center gap-1.5">
                              {task.status === "ANTREAN" ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    updateMicroTaskMutation.mutate({
                                      id: task.id,
                                      status: "DIKERJAKAN",
                                    })
                                  }
                                >
                                  Mulai
                                </Button>
                              ) : null}
                              {task.status !== "SELESAI" ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    updateMicroTaskMutation.mutate({
                                      id: task.id,
                                      status: "SELESAI",
                                    })
                                  }
                                >
                                  Selesai
                                </Button>
                              ) : null}
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() =>
                                  deleteMicroTaskMutation.mutate(task.id)
                                }
                                aria-label="Hapus tugas"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card surface="canvas" className="lg:col-span-6">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>Target Mikro Harian</CardTitle>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => setTaskModalOpen(true)}
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                  >
                    Target Baru
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="p-0 sm:p-0">
                {dailyMicroTasks.length === 0 ? (
                  <div className="px-6 py-10 text-center">
                    <p className="font-display text-base font-bold text-ink">
                      Belum ada target mikro harian
                    </p>
                    <p className="mt-1 text-xs text-ink-subtle">
                      Pecah pengerjaan bab menjadi sesi fokus 20 sampai 45 menit.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y-2 divide-ink">
                    {dailyMicroTasks.map((task) => {
                      const ch = task.chapterId
                        ? chapterMap.get(task.chapterId)
                        : null;
                      return (
                        <div
                          key={task.id}
                          className="space-y-3 px-6 py-4 sm:px-7"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {ch ? <Badge variant="netral">{ch.title}</Badge> : null}
                              <span className="font-mono-tabular text-xs font-semibold text-ink-subtle">
                                {task.estimatedMinutes} mnt
                              </span>
                            </div>
                            {task.status === "SELESAI" ? (
                              <Badge variant="selesai">Selesai</Badge>
                            ) : task.status === "DIKERJAKAN" ? (
                              <Badge variant="kritis">Dikerjakan</Badge>
                            ) : (
                              <Badge variant="draf">Antrean</Badge>
                            )}
                          </div>

                          <p className="text-sm font-semibold text-ink">
                            {task.title}
                          </p>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                updateMicroTaskMutation.mutate({
                                  id: task.id,
                                  isWaitingTimeQueue: true,
                                })
                              }
                            >
                              Jadikan Jeda Tunggu
                            </Button>

                            <div className="flex items-center gap-1.5">
                              {task.status !== "SELESAI" ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    updateMicroTaskMutation.mutate({
                                      id: task.id,
                                      status: "SELESAI",
                                    })
                                  }
                                >
                                  Selesai
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    updateMicroTaskMutation.mutate({
                                      id: task.id,
                                      status: "ANTREAN",
                                    })
                                  }
                                >
                                  Ulangi
                                </Button>
                              )}
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() =>
                                  deleteMicroTaskMutation.mutate(task.id)
                                }
                                aria-label="Hapus target mikro"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB STATUS SIKLUS BAB */}
        <TabsContent value="siklus">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bab</TableHead>
                <TableHead>Versi Terkini</TableHead>
                <TableHead>Progres (%)</TableHead>
                <TableHead>Status Siklus</TableHead>
                <TableHead>Atur Progres Cepat</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.chapters.map((ch) => (
                <TableRow key={ch.id}>
                  <TableCell className="font-bold">{ch.title}</TableCell>
                  <TableCell>
                    <Badge variant="netral" mono>
                      {ch.currentVersionLabel}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono-tabular font-bold">
                    {ch.completionPercent}%
                  </TableCell>
                  <TableCell>
                    <select
                      aria-label={`Pilih status siklus untuk ${ch.title}`}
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
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[25, 50, 75, 100].map((pct) => (
                        <Button
                          key={pct}
                          size="sm"
                          variant={
                            ch.completionPercent === pct
                              ? "primary"
                              : "outline"
                          }
                          onClick={() =>
                            chapterStatusMutation.mutate({
                              chapterId: ch.id,
                              status:
                                pct === 100 && ch.status === "DRAF"
                                  ? "MENUNGGU_KOREKSI_DOSEN"
                                  : ch.status,
                              completionPercent: pct,
                            })
                          }
                          className="font-mono-tabular"
                        >
                          {pct}%
                        </Button>
                      ))}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>
      </Tabs>

      {/* Modal Tambah Tiket Revisi Mandiri */}
      <Modal
        open={ticketModalOpen}
        onClose={() => setTicketModalOpen(false)}
        title="Buat Tiket Revisi Dosen"
        footer={
          <>
            <Button variant="outline" onClick={() => setTicketModalOpen(false)}>
              Batal
            </Button>
            <Button
              variant="primary"
              disabled={
                !newTicketChapterId ||
                !newTicketFeedback.trim() ||
                !newTicketInstruction.trim()
              }
              isLoading={createTicketMutation.isPending}
              onClick={() =>
                createTicketMutation.mutate({
                  chapterId: newTicketChapterId,
                  sourceFeedbackLine: newTicketFeedback.trim(),
                  actionableInstruction: newTicketInstruction.trim(),
                })
              }
            >
              Simpan Tiket
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <SelectField
            label="Bab Terkait"
            value={newTicketChapterId}
            onChange={(e) => setNewTicketChapterId(e.target.value)}
            options={data.chapters.map((c) => ({
              value: c.id,
              label: c.title,
            }))}
          />
          <Textarea
            label="Kutipan Masukan Dosen"
            required
            rows={2}
            value={newTicketFeedback}
            onChange={(e) => setNewTicketFeedback(e.target.value)}
            placeholder="Contoh: Tambahkan analisis kompleksitas memori pada subbab 3.4"
          />
          <Textarea
            label="Instruksi Aksi Perbaikan"
            required
            rows={2}
            value={newTicketInstruction}
            onChange={(e) => setNewTicketInstruction(e.target.value)}
            placeholder="Contoh: Hitung kebutuhan RAM teoritis per parameter 4-bit ke Tabel 3.3"
          />
        </div>
      </Modal>

      {/* Modal Tambah Target Mikro / Jeda Tunggu */}
      <Modal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title="Tambah Target Mikro"
        footer={
          <>
            <Button variant="outline" onClick={() => setTaskModalOpen(false)}>
              Batal
            </Button>
            <Button
              variant="primary"
              disabled={!newTaskTitle.trim()}
              isLoading={createMicroTaskMutation.isPending}
              onClick={() => createMicroTaskMutation.mutate()}
            >
              Simpan Target
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Judul Tugas Mikro"
            required
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            placeholder="Contoh: Sarikan 2 jurnal metode AWQ 4-bit untuk Subbab 2.4"
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              label="Bab Terkait"
              value={newTaskChapterId}
              onChange={(e) => setNewTaskChapterId(e.target.value)}
              options={data.chapters.map((c) => ({
                value: c.id,
                label: c.title,
              }))}
            />
            <SelectField
              label="Kategori Tugas"
              value={newTaskCategory}
              onChange={(e) =>
                setNewTaskCategory(e.target.value as MicroTaskCategory)
              }
              options={MICRO_CATEGORY_OPTIONS}
            />
          </div>
          <Input
            label="Estimasi Durasi (Menit)"
            type="number"
            min={15}
            max={90}
            value={newTaskMinutes}
            onChange={(e) => setNewTaskMinutes(Number(e.target.value))}
            className="font-mono-tabular"
          />

          <label className="flex items-start gap-2.5 brutal-panel bg-surface p-3.5 cursor-pointer">
            <input
              type="checkbox"
              checked={newTaskWaitingQueue}
              onChange={(e) => setNewTaskWaitingQueue(e.target.checked)}
              className="mt-1 h-4 w-4 accent-burgundy"
            />
            <span className="text-xs leading-relaxed text-ink">
              <strong>Masukkan ke Antrean Jeda Tunggu:</strong> Siap dikerjakan
              paralel saat ada bab yang sedang ditinjau dosen.
            </span>
          </label>
        </div>
      </Modal>
    </div>
  );
}
