"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { del as idbDel, get as idbGet, set as idbSet } from "idb-keyval";
import {
  ExternalLink,
  Eye,
  FolderGit2,
  GitCompare,
  History,
  Lock,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Save,
  Settings2,
  Trash2,
  Unlock,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
  Input,
  Modal,
  SelectField,
} from "@/components/ui";
import type { CampusTemplateConfig } from "@/db/schema";
import { cn } from "@/lib/cn";
import { api } from "@/lib/rpc";
import type {
  NaskahWorkspaceDto,
  TechnicalAssetType,
} from "@/server/queries";

const TipTapAcademicEditor = dynamic(
  () => import("./tiptap-academic-editor"),
  {
    ssr: false,
    loading: () => (
      <div className="brutal-panel bg-canvas p-12 text-center">
        <p className="font-display text-base font-bold text-ink">
          Menyiapkan ruang tulis…
        </p>
      </div>
    ),
  }
);

const SnapshotDiffModal = dynamic(() => import("./snapshot-diff-modal"), {
  ssr: false,
});

const CampusExportPanel = dynamic(() => import("./campus-export-panel"), {
  ssr: false,
  loading: () => (
    <div className="brutal-panel bg-surface p-6 text-xs font-semibold text-ink">
      Memuat pengaturan format & ekspor dokumen…
    </div>
  ),
});

function countWordsSimple(text: string): number {
  const cleaned = text
    .replace(/[#>*_`~-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(" ").length;
}

const ASSET_TYPE_LABELS: Record<TechnicalAssetType, string> = {
  GITHUB_REPO: "Repositori GitHub",
  SKRIP_EKSPERIMEN: "Skrip Eksperimen",
  LOG_BENCHMARK: "Log Benchmark",
  DATASET: "Dataset Riset",
  DIAGRAM_ARSITEKTUR: "Diagram Arsitektur",
};

const CHAPTER_TAB_LABELS: Record<string, string> = {
  ABSTRAK: "Abstrak",
  BAB_1: "Bab I",
  BAB_2: "Bab II",
  BAB_3: "Bab III",
  BAB_4: "Bab IV",
  BAB_5: "Bab V",
  DAFTAR_PUSTAKA: "Daftar Pustaka",
};

interface LocalDraftBackup {
  contentMarkdown: string;
  savedAt: string;
}

export function NaskahClient({
  initialData,
}: {
  initialData: NaskahWorkspaceDto;
}) {
  const queryClient = useQueryClient();

  const naskahQuery = useQuery({
    queryKey: ["naskah"],
    queryFn: async () => {
      const res = await api.api.naskah.$get();
      if (!res.ok) throw new Error("Gagal memuat data Ruang Naskah.");
      return res.json();
    },
    initialData,
  });

  const data = naskahQuery.data;

  const defaultChapter =
    data.chapters.find((c) => c.code === "BAB_1") ?? data.chapters[0]!;
  const [selectedChapterId, setSelectedChapterId] = useState(defaultChapter.id);

  const activeChapter = useMemo(
    () =>
      data.chapters.find((c) => c.id === selectedChapterId) ?? defaultChapter,
    [data.chapters, defaultChapter, selectedChapterId]
  );

  // --- Draft-First Mode & Word Goal State ---
  const [draftFirstMode, setDraftFirstMode] = useState(false);
  const [manualFormatUnlocked, setManualFormatUnlocked] = useState(false);
  const [baselineWordCount, setBaselineWordCount] = useState(
    activeChapter.wordCount
  );

  const [liveMarkdown, setLiveMarkdown] = useState(
    activeChapter.contentMarkdown
  );
  const [syncState, setSyncState] = useState<
    "TERSIMPAN" | "DRAF_LOKAL" | "MENYIMPAN"
  >("TERSIMPAN");
  const [recoverableBackup, setRecoverableBackup] =
    useState<LocalDraftBackup | null>(null);

  const [contextDrawerOpen, setContextDrawerOpen] = useState(true);
  const [templatePanelOpen, setTemplatePanelOpen] = useState(false);
  const [diffModalOpen, setDiffModalOpen] = useState(false);
  const [snapshotModalOpen, setSnapshotModalOpen] = useState(false);
  const [snapshotNote, setSnapshotNote] = useState(
    "Pembaruan argumen dan sitasi bab"
  );

  const debounceTimerRef = useRef<number | null>(null);

  // Sinkronkan atribut HTML untuk menyembunyikan App Shell saat Draft-First aktif
  useEffect(() => {
    if (draftFirstMode) {
      document.documentElement.dataset.draftFirst = "true";
    } else {
      delete document.documentElement.dataset.draftFirst;
    }
    return () => {
      delete document.documentElement.dataset.draftFirst;
    };
  }, [draftFirstMode]);

  // Saat berpindah bab, periksa cadangan lokal
  useEffect(() => {
    setLiveMarkdown(activeChapter.contentMarkdown);
    setBaselineWordCount(activeChapter.wordCount);
    setSyncState("TERSIMPAN");

    const idbKey = `skripsi-os:draft:${activeChapter.id}`;
    void idbGet<LocalDraftBackup>(idbKey).then((backup) => {
      if (
        backup &&
        backup.contentMarkdown.trim() !== activeChapter.contentMarkdown.trim()
      ) {
        setRecoverableBackup(backup);
      } else {
        setRecoverableBackup(null);
      }
    });
  }, [activeChapter.id, activeChapter.contentMarkdown, activeChapter.wordCount]);

  const autosaveMutation = useMutation({
    mutationFn: async ({
      chapterId,
      contentMarkdown,
      contentJson,
    }: {
      chapterId: string;
      contentMarkdown: string;
      contentJson: Record<string, unknown> | null;
    }) => {
      const res = await api.api.naskah.chapters[":id"].$patch({
        param: { id: chapterId },
        json: { contentMarkdown, contentJson },
      });
      if (!res.ok) throw new Error("Penyimpanan otomatis gagal.");
      return res.json();
    },
    onSuccess: async (_res, vars) => {
      setSyncState("TERSIMPAN");
      await idbDel(`skripsi-os:draft:${vars.chapterId}`);
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
    onError: () => {
      setSyncState("DRAF_LOKAL");
    },
  });

  const handleEditorChange = useCallback(
    (nextMarkdown: string, nextJson: Record<string, unknown>) => {
      setLiveMarkdown(nextMarkdown);
      setSyncState("DRAF_LOKAL");

      const idbKey = `skripsi-os:draft:${activeChapter.id}`;
      void idbSet(idbKey, {
        contentMarkdown: nextMarkdown,
        savedAt: new Date().toISOString(),
      } satisfies LocalDraftBackup);

      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = window.setTimeout(() => {
        setSyncState("MENYIMPAN");
        autosaveMutation.mutate({
          chapterId: activeChapter.id,
          contentMarkdown: nextMarkdown,
          contentJson: nextJson,
        });
      }, 800);
    },
    [activeChapter.id, autosaveMutation]
  );

  // --- Snapshot Versi & Pintasan Ctrl/Cmd+S ---
  const createSnapshotMutation = useMutation({
    mutationFn: async (summaryNote: string) => {
      const res = await api.api.naskah.snapshots.$post({
        json: {
          chapterId: activeChapter.id,
          summaryNote,
          contentMarkdown: liveMarkdown,
          isAutomatic: false,
        },
      });
      if (!res.ok) throw new Error("Gagal membuat snapshot versi.");
      return res.json();
    },
    onSuccess: () => {
      setSnapshotModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["naskah"] });
      void queryClient.invalidateQueries({ queryKey: ["bimbingan"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        createSnapshotMutation.mutate("Snapshot cepat via pintasan Ctrl+S");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [createSnapshotMutation]);

  const deleteSnapshotMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.naskah.snapshots[":id"].$delete({
        param: { id },
      });
      if (!res.ok) throw new Error("Gagal menghapus snapshot.");
      return res.json();
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["naskah"] });
    },
  });

  // --- Template Kampus ---
  const saveTemplateMutation = useMutation({
    mutationFn: async ({
      cfg,
      goal,
    }: {
      cfg: CampusTemplateConfig;
      goal: number;
    }) => {
      const res = await api.api.naskah.template.$patch({
        json: {
          ...cfg,
          dailyWordGoal: goal,
        },
      });
      if (!res.ok) throw new Error("Gagal menyimpan template kampus.");
      return res.json();
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["naskah"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  // --- Selesaikan Tiket Revisi Lintas-Modul ---
  const resolveTicketMutation = useMutation({
    mutationFn: async (ticketId: string) => {
      const res = await api.api.bimbingan.tickets[":id"].$patch({
        param: { id: ticketId },
        json: { status: "SELESAI" },
      });
      if (!res.ok) throw new Error("Gagal menyelesaikan tiket revisi.");
      return res.json();
    },
    onMutate: async (ticketId) => {
      await queryClient.cancelQueries({ queryKey: ["naskah"] });
      const prev = queryClient.getQueryData<NaskahWorkspaceDto>(["naskah"]);
      if (prev) {
        queryClient.setQueryData<NaskahWorkspaceDto>(["naskah"], {
          ...prev,
          openTickets: prev.openTickets.filter((t) => t.id !== ticketId),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["naskah"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["naskah"] });
      void queryClient.invalidateQueries({ queryKey: ["bimbingan"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  // --- Laci Aset Teknis ---
  const [assetType, setAssetType] = useState<TechnicalAssetType>("GITHUB_REPO");
  const [assetLabel, setAssetLabel] = useState("");
  const [assetUrl, setAssetUrl] = useState("");

  const createAssetMutation = useMutation({
    mutationFn: async () => {
      const res = await api.api.naskah.assets.$post({
        json: {
          chapterId: activeChapter.id,
          assetType,
          label: assetLabel.trim(),
          resourceUrl: assetUrl.trim(),
        },
      });
      if (!res.ok) throw new Error("Gagal menambah aset teknis.");
      return res.json();
    },
    onSuccess: () => {
      setAssetLabel("");
      setAssetUrl("");
      void queryClient.invalidateQueries({ queryKey: ["naskah"] });
    },
  });

  const deleteAssetMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.naskah.assets[":id"].$delete({
        param: { id },
      });
      if (!res.ok) throw new Error("Gagal menghapus aset.");
      return res.json();
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["naskah"] });
    },
  });

  const liveWordCount = useMemo(
    () => countWordsSimple(liveMarkdown),
    [liveMarkdown]
  );
  const wordsAddedInSession = Math.max(0, liveWordCount - baselineWordCount);
  const dailyGoal = data.project.dailyWordGoal || 350;
  const dailyGoalProgress = Math.min(
    100,
    Math.round((wordsAddedInSession / dailyGoal) * 100)
  );
  const goalReached = wordsAddedInSession >= dailyGoal;
  const toolbarHidden = draftFirstMode && !goalReached && !manualFormatUnlocked;

  const chapterSnapshots = useMemo(
    () => data.snapshots.filter((s) => s.chapterId === activeChapter.id),
    [activeChapter.id, data.snapshots]
  );
  const chapterTickets = useMemo(
    () => data.openTickets.filter((t) => t.chapterId === activeChapter.id),
    [activeChapter.id, data.openTickets]
  );
  const chapterAssets = useMemo(
    () => data.assets.filter((a) => a.chapterId === activeChapter.id),
    [activeChapter.id, data.assets]
  );

  return (
    <div className="space-y-8">
      {/* Header Mode Tulis Draft-First (tenang seperti kertas cetak) vs Mode Standar */}
      {draftFirstMode ? (
        <div
          data-print-hide="true"
          className="mx-auto w-full max-w-3xl space-y-3 border-b-2 border-ink pb-4 pt-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-display text-xl font-bold text-ink">
                {activeChapter.title}
              </span>
              <span className="font-mono-tabular text-xs font-semibold text-ink-subtle">
                {liveWordCount.toLocaleString("id-ID")} kata (+
                {wordsAddedInSession} / {dailyGoal})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs text-ink-subtle">
                <span
                  className={cn(
                    "h-1.5 w-1.5",
                    syncState === "TERSIMPAN"
                      ? "bg-status-ok"
                      : "bg-status-warn"
                  )}
                  aria-hidden="true"
                />
                <span>
                  {syncState === "TERSIMPAN"
                    ? "Tersimpan"
                    : syncState === "MENYIMPAN"
                      ? "Menyimpan…"
                      : "Draf lokal"}
                </span>
              </span>

              {toolbarHidden ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setManualFormatUnlocked(true)}
                  leftIcon={<Unlock className="h-3.5 w-3.5" />}
                >
                  Buka Format
                </Button>
              ) : null}

              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setDraftFirstMode(false);
                  setManualFormatUnlocked(false);
                }}
              >
                Keluar Fokus
              </Button>
            </div>
          </div>

          <div className="h-1.5 w-full bg-surface">
            <div
              className={
                goalReached ? "h-full bg-status-ok" : "h-full bg-burgundy"
              }
              style={{ width: `${dailyGoalProgress}%` }}
            />
          </div>
        </div>
      ) : (
        <div data-print-hide="true" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-display text-3xl font-bold text-ink">
                Ruang Naskah
              </h1>
              <p className="mt-1 text-sm text-ink-subtle">
                Penulisan per bab, riwayat versi, dan ekspor format kampus.
              </p>
            </div>

            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-subtle">
              <span
                className={cn(
                  "h-1.5 w-1.5",
                  syncState === "TERSIMPAN" ? "bg-status-ok" : "bg-status-warn"
                )}
                aria-hidden="true"
              />
              <span>
                {syncState === "TERSIMPAN"
                  ? "Tersimpan"
                  : syncState === "MENYIMPAN"
                    ? "Menyimpan…"
                    : "Draf lokal"}
              </span>
            </span>
          </div>

          {/* Strip aksi 1 baris penuh di bawah judul */}
          <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1">
            <Button
              size="sm"
              variant="outline"
              className="shrink-0"
              onClick={() => {
                setDraftFirstMode(true);
                setManualFormatUnlocked(false);
              }}
              leftIcon={
                toolbarHidden ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )
              }
            >
              Mode Draft-First
            </Button>

            <Button
              size="sm"
              variant="outline"
              className="shrink-0"
              onClick={() => setDiffModalOpen(true)}
              leftIcon={<GitCompare className="h-3.5 w-3.5" />}
            >
              Bandingkan Versi
            </Button>

            <Button
              size="sm"
              variant="outline"
              className="shrink-0"
              onClick={() => setTemplatePanelOpen((prev) => !prev)}
              leftIcon={<Settings2 className="h-3.5 w-3.5" />}
            >
              Format & Ekspor
            </Button>

            <Button
              size="sm"
              variant="primary"
              className="shrink-0"
              isLoading={createSnapshotMutation.isPending}
              onClick={() => setSnapshotModalOpen(true)}
              leftIcon={<Save className="h-3.5 w-3.5" />}
            >
              Simpan Snapshot
            </Button>

            <Button
              size="icon"
              variant="outline"
              className="ml-auto shrink-0"
              onClick={() => setContextDrawerOpen((prev) => !prev)}
              aria-label={
                contextDrawerOpen
                  ? "Tutup panel konteks bab"
                  : "Buka panel konteks bab"
              }
            >
              {contextDrawerOpen ? (
                <PanelRightClose className="h-4 w-4" />
              ) : (
                <PanelRightOpen className="h-4 w-4" />
              )}
            </Button>
          </div>

          {/* Tab bab 1 baris tunggal dengan label ringkas */}
          <div
            role="navigation"
            aria-label="Pilih bagian naskah skripsi"
            className="flex flex-nowrap items-end gap-0 overflow-x-auto whitespace-nowrap border-b-2 border-ink"
          >
            {data.chapters.map((ch) => {
              const isSelected = ch.id === activeChapter.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  title={ch.title}
                  onClick={() => setSelectedChapterId(ch.id)}
                  className={cn(
                    "-mb-[2px] shrink-0 border-2 px-4 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors duration-100 ease-linear",
                    isSelected
                      ? "border-ink bg-ink text-canvas"
                      : "border-transparent border-b-ink bg-transparent text-ink-subtle hover:bg-surface hover:text-ink"
                  )}
                >
                  {CHAPTER_TAB_LABELS[ch.code] ?? ch.title}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Peringatan Pemulihan Cadangan Lokal */}
      {recoverableBackup ? (
        <div
          data-print-hide="true"
          role="alert"
          className={cn(
            "brutal-panel bg-surface px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs",
            draftFirstMode && "mx-auto max-w-3xl"
          )}
        >
          <div>
            <p className="font-bold text-ink">
              Ditemukan cadangan draf lokal yang belum tersinkronisasi
            </p>
            <p className="text-ink-subtle">
              Disimpan pukul{" "}
              {new Date(recoverableBackup.savedAt).toLocaleTimeString("id-ID")}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setLiveMarkdown(recoverableBackup.contentMarkdown);
                setRecoverableBackup(null);
                autosaveMutation.mutate({
                  chapterId: activeChapter.id,
                  contentMarkdown: recoverableBackup.contentMarkdown,
                  contentJson: null,
                });
              }}
            >
              Pulihkan Draf
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void idbDel(`skripsi-os:draft:${activeChapter.id}`);
                setRecoverableBackup(null);
              }}
            >
              Abaikan
            </Button>
          </div>
        </div>
      ) : null}

      {/* Panel Mesin Template Format Kampus & Ekspor */}
      {templatePanelOpen && !draftFirstMode ? (
        <div data-print-hide="true">
          <CampusExportPanel
            thesisTitle={data.project.validatedTitle}
            studentName={data.studentName}
            template={data.project.campusTemplateConfig}
            dailyWordGoal={data.project.dailyWordGoal}
            activeChapter={{
              ...activeChapter,
              contentMarkdown: liveMarkdown,
            }}
            allChapters={data.chapters.map((ch) =>
              ch.id === activeChapter.id
                ? { ...ch, contentMarkdown: liveMarkdown }
                : ch
            )}
            references={data.references}
            isSavingTemplate={saveTemplateMutation.isPending}
            onSaveTemplate={(cfg, goal) =>
              saveTemplateMutation.mutate({ cfg, goal })
            }
          />
        </div>
      ) : null}

      {/* Ruang Utama Editor (max-w-3xl mx-auto) + Sidebar Konteks Tipis Tegas */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div
          className={
            !draftFirstMode && contextDrawerOpen
              ? "lg:col-span-8"
              : "lg:col-span-12"
          }
        >
          <div className="mx-auto w-full max-w-3xl space-y-3">
            {!draftFirstMode ? (
              <h2
                data-print-hide="true"
                className="border-b-2 border-ink pb-3 font-display text-2xl font-bold text-ink"
              >
                {activeChapter.title}
              </h2>
            ) : null}

            {!draftFirstMode ? (
              <div
                data-print-hide="true"
                className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-subtle"
              >
                <div className="flex items-center gap-2">
                  <Badge variant="netral" mono>
                    {activeChapter.currentVersionLabel}
                  </Badge>
                  <span>
                    Status: {activeChapter.status.replaceAll("_", " ")}
                  </span>
                </div>
                <span className="font-mono-tabular font-bold text-ink">
                  {liveWordCount.toLocaleString("id-ID")} /{" "}
                  {activeChapter.targetWordCount.toLocaleString("id-ID")} kata
                </span>
              </div>
            ) : null}

            <TipTapAcademicEditor
              chapterId={activeChapter.id}
              initialMarkdown={liveMarkdown}
              references={data.references}
              toolbarHidden={toolbarHidden}
              draftFirstMode={draftFirstMode}
              onChange={handleEditorChange}
            />
          </div>
        </div>

        {/* Sidebar Konteks Lintas-Modul dengan batas tipis tegas tanpa kotak bersarang */}
        {!draftFirstMode && contextDrawerOpen ? (
          <aside
            data-print-hide="true"
            aria-label="Konteks revisi, versi, dan aset teknis bab"
            className="lg:col-span-4 border-t-2 border-ink pt-6 lg:border-t-0 lg:border-l-2 lg:pt-0 lg:pl-7 divide-y-2 divide-ink"
          >
            {/* 1. Tiket Revisi Bab Aktif */}
            <section className="pb-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-ink">
                  Tiket Revisi Bab Ini
                </h2>
                <Badge variant="kritis" mono>
                  {chapterTickets.length}
                </Badge>
              </div>

              {chapterTickets.length === 0 ? (
                <p className="text-xs text-ink-subtle">
                  Tidak ada tiket revisi terbuka pada {activeChapter.title}.
                </p>
              ) : (
                <div className="divide-y divide-ink/20">
                  {chapterTickets.map((ticket) => (
                    <div
                      key={ticket.id}
                      className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-0"
                    >
                      <p className="text-xs font-medium leading-relaxed text-ink">
                        {ticket.actionableInstruction}
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => resolveTicketMutation.mutate(ticket.id)}
                        className="shrink-0"
                      >
                        Selesai
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 2. Riwayat Snapshot Versi Bab */}
            <section className="py-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-ink">
                  Riwayat Versi
                </h2>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setDiffModalOpen(true)}
                  leftIcon={<History className="h-3.5 w-3.5" />}
                >
                  Diff
                </Button>
              </div>

              {chapterSnapshots.length === 0 ? (
                <p className="text-xs text-ink-subtle">
                  Tekan Ctrl+S untuk menyimpan snapshot versi bertanggal.
                </p>
              ) : (
                <ul className="divide-y divide-ink/20">
                  {chapterSnapshots.slice(0, 5).map((snap) => (
                    <li
                      key={snap.id}
                      className="flex items-start justify-between gap-2 py-3 first:pt-1 last:pb-0 text-xs"
                    >
                      <div className="space-y-1">
                        <Badge variant="netral" mono>
                          {snap.versionLabel}
                        </Badge>
                        <p className="font-medium text-ink">
                          {snap.summaryNote}
                        </p>
                        <p className="font-mono-tabular text-ink-subtle">
                          {snap.wordCount} kata (
                          {snap.wordDelta >= 0
                            ? `+${snap.wordDelta}`
                            : snap.wordDelta}
                          )
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteSnapshotMutation.mutate(snap.id)}
                        aria-label={`Hapus snapshot ${snap.versionLabel}`}
                        className="p-1 text-ink-subtle hover:text-burgundy cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* 3. Aset Teknis Bab */}
            <section className="pt-6 space-y-4">
              <div className="flex items-center gap-2">
                <FolderGit2
                  className="h-4 w-4 text-burgundy"
                  aria-hidden="true"
                />
                <h2 className="font-display text-lg font-bold text-ink">
                  Aset Teknis Bab
                </h2>
              </div>

              {chapterAssets.length > 0 ? (
                <ul className="divide-y divide-ink/20 border-b-2 border-ink pb-3">
                  {chapterAssets.map((ast) => (
                    <li
                      key={ast.id}
                      className="flex items-start justify-between gap-2 py-2.5 first:pt-0 text-xs"
                    >
                      <div className="min-w-0 space-y-1">
                        <Badge variant="draf">
                          {ASSET_TYPE_LABELS[ast.assetType]}
                        </Badge>
                        <a
                          href={ast.resourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 font-bold text-burgundy underline underline-offset-2 truncate hover:text-ink"
                        >
                          <span className="truncate">{ast.label}</span>
                          <ExternalLink
                            className="h-3 w-3 shrink-0"
                            aria-hidden="true"
                          />
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteAssetMutation.mutate(ast.id)}
                        aria-label={`Hapus aset ${ast.label}`}
                        className="p-1 text-ink-subtle hover:text-burgundy cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="flex flex-col gap-3">
                <SelectField
                  label="Jenis Aset"
                  value={assetType}
                  onChange={(e) =>
                    setAssetType(e.target.value as TechnicalAssetType)
                  }
                  options={[
                    { value: "GITHUB_REPO", label: "Repositori GitHub" },
                    { value: "SKRIP_EKSPERIMEN", label: "Skrip Eksperimen" },
                    { value: "LOG_BENCHMARK", label: "Log Benchmark" },
                    { value: "DATASET", label: "Dataset Riset" },
                    {
                      value: "DIAGRAM_ARSITEKTUR",
                      label: "Diagram Arsitektur",
                    },
                  ]}
                />
                <Input
                  label="Nama Aset"
                  value={assetLabel}
                  onChange={(e) => setAssetLabel(e.target.value)}
                  placeholder="Contoh: Skrip Benchmark AWQ 4-bit"
                />
                <Input
                  label="URL Tautan"
                  value={assetUrl}
                  onChange={(e) => setAssetUrl(e.target.value)}
                  placeholder="https://github.com/..."
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!assetLabel.trim() || !assetUrl.trim()}
                  isLoading={createAssetMutation.isPending}
                  onClick={() => createAssetMutation.mutate()}
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                >
                  Simpan Tautan Aset
                </Button>
              </div>
            </section>
          </aside>
        ) : null}
      </div>

      {/* Modal Simpan Snapshot Bertanggal */}
      <Modal
        open={snapshotModalOpen}
        onClose={() => setSnapshotModalOpen(false)}
        title={`Simpan Snapshot ${activeChapter.title}`}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setSnapshotModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              variant="primary"
              disabled={!snapshotNote.trim()}
              isLoading={createSnapshotMutation.isPending}
              onClick={() => createSnapshotMutation.mutate(snapshotNote)}
            >
              Simpan Snapshot
            </Button>
          </>
        }
      >
        <Input
          label="Catatan Perubahan Versi"
          required
          value={snapshotNote}
          onChange={(e) => setSnapshotNote(e.target.value)}
          placeholder="Contoh: Menambahkan sintesis 4 jurnal kuantisasi terbaru"
        />
      </Modal>

      {/* Modal Pembanding Versi (Side-by-Side Diff Viewer) */}
      {diffModalOpen ? (
        <SnapshotDiffModal
          open={diffModalOpen}
          onClose={() => setDiffModalOpen(false)}
          chapterTitle={activeChapter.title}
          currentDraftMarkdown={liveMarkdown}
          snapshots={chapterSnapshots}
        />
      ) : null}
    </div>
  );
}
