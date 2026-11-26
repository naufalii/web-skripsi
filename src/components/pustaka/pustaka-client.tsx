"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  ChevronDown,
  ClipboardCopy,
  Download,
  Edit3,
  FilePlus2,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Modal,
  SelectField,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@/components/ui";
import {
  exportReferencesToBibtex,
  exportReferencesToRis,
  formatBibliographyApa7,
  formatBibliographyIeee,
  formatInTextApa7,
  formatInTextIeee,
} from "@/lib/citations";
import { api } from "@/lib/rpc";
import type {
  PustakaWorkspaceDto,
  ReferenceReadStatus,
  ReferenceRelationType,
  SerializedReference,
} from "@/server/queries";

const LiteratureGraphView = dynamic(
  () => import("./literature-graph-view"),
  {
    ssr: false,
    loading: () => (
      <div className="brutal-panel bg-surface p-10 text-center">
        <p className="font-display text-base font-bold text-ink">
          Memuat Peta Keterkaitan Jurnal…
        </p>
      </div>
    ),
  }
);

function triggerDownloadTextFile(
  content: string,
  fileName: string,
  mimeType: string
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function PustakaClient({
  initialData,
}: {
  initialData: PustakaWorkspaceDto;
}) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("matriks");
  const [exportOpen, setExportOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(event.target as Node)
      ) {
        setExportOpen(false);
      }
    };
    window.addEventListener("mousedown", handleOutsideClick);
    return () => window.removeEventListener("mousedown", handleOutsideClick);
  }, [exportOpen]);

  const pustakaQuery = useQuery({
    queryKey: ["pustaka"],
    queryFn: async () => {
      const res = await api.api.pustaka.$get();
      if (!res.ok) throw new Error("Gagal memuat data Pustaka.");
      return res.json();
    },
    initialData,
  });

  const data = pustakaQuery.data;
  const currentYear = new Date().getFullYear();
  const chapterMap = useMemo(
    () => new Map(data.chapters.map((c) => [c.id, c])),
    [data.chapters]
  );

  // --- Filter & Pencarian Matriks ---
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("SEMUA");
  const [chapterFilter, setChapterFilter] = useState("SEMUA");
  const [onlyRecentFiveYears, setOnlyRecentFiveYears] = useState(false);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const filteredReferences = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return data.references.filter((ref) => {
      if (statusFilter !== "SEMUA" && ref.readStatus !== statusFilter) {
        return false;
      }
      if (chapterFilter !== "SEMUA" && ref.chapterId !== chapterFilter) {
        return false;
      }
      if (onlyRecentFiveYears && currentYear - ref.publicationYear > 5) {
        return false;
      }
      if (!q) return true;
      return (
        ref.title.toLowerCase().includes(q) ||
        ref.authors.some((a) => a.toLowerCase().includes(q)) ||
        ref.venueName.toLowerCase().includes(q) ||
        (ref.methodology ?? "").toLowerCase().includes(q) ||
        (ref.researchGap ?? "").toLowerCase().includes(q) ||
        (ref.doi ?? "").toLowerCase().includes(q)
      );
    });
  }, [
    chapterFilter,
    currentYear,
    data.references,
    onlyRecentFiveYears,
    searchTerm,
    statusFilter,
  ]);

  // --- Virtualizer (@tanstack/react-virtual) dengan tinggi baris dinamis ---
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const rowVirtualizer = useVirtualizer({
    count: filteredReferences.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => 168,
    overscan: 6,
  });

  // --- Modal Terpadu Tambah / Ubah Referensi (Tab: DOI Crossref, Manual, Impor) ---
  const [refModalOpen, setRefModalOpen] = useState(false);
  const [addModeTab, setAddModeTab] = useState("doi");
  const [editingRefId, setEditingRefId] = useState<string | null>(null);

  const [doiInput, setDoiInput] = useState("");
  const [doiError, setDoiError] = useState<string | null>(null);

  const [formTitle, setFormTitle] = useState("");
  const [formAuthors, setFormAuthors] = useState("");
  const [formYear, setFormYear] = useState(currentYear);
  const [formVenue, setFormVenue] = useState("");
  const [formVolume, setFormVolume] = useState("");
  const [formIssue, setFormIssue] = useState("");
  const [formPages, setFormPages] = useState("");
  const [formDoi, setFormDoi] = useState("");
  const [formUrl, setFormUrl] = useState("");
  const [formChapterId, setFormChapterId] = useState(
    data.chapters[1]?.id ?? data.chapters[0]?.id ?? ""
  );
  const [formMethod, setFormMethod] = useState("");
  const [formFindings, setFormFindings] = useState("");
  const [formGap, setFormGap] = useState("");
  const [formReadStatus, setFormReadStatus] =
    useState<ReferenceReadStatus>("BELUM_DIBACA");

  // --- Impor Batch BibTeX / RIS ---
  const [importFormat, setImportFormat] = useState<"BIBTEX" | "RIS">("BIBTEX");
  const [importText, setImportText] = useState("");

  const openAddReferenceModal = (initialSubTab: "doi" | "manual" | "impor" = "doi") => {
    setEditingRefId(null);
    setAddModeTab(initialSubTab);
    setDoiError(null);
    setFormTitle("");
    setFormAuthors("");
    setFormYear(currentYear);
    setFormVenue("");
    setFormVolume("");
    setFormIssue("");
    setFormPages("");
    setFormDoi("");
    setFormUrl("");
    setFormMethod("");
    setFormFindings("");
    setFormGap("");
    setFormReadStatus("BELUM_DIBACA");
    setRefModalOpen(true);
  };

  const openEditRefModal = (ref: SerializedReference) => {
    setEditingRefId(ref.id);
    setAddModeTab("manual");
    setFormTitle(ref.title);
    setFormAuthors(ref.authors.join("; "));
    setFormYear(ref.publicationYear);
    setFormVenue(ref.venueName);
    setFormVolume(ref.volume ?? "");
    setFormIssue(ref.issue ?? "");
    setFormPages(ref.pages ?? "");
    setFormDoi(ref.doi ?? "");
    setFormUrl(ref.url ?? "");
    setFormChapterId(ref.chapterId ?? "");
    setFormMethod(ref.methodology ?? "");
    setFormFindings(ref.keyFindings ?? "");
    setFormGap(ref.researchGap ?? "");
    setFormReadStatus(ref.readStatus);
    setRefModalOpen(true);
  };

  const resolveDoiMutation = useMutation({
    mutationFn: async (doi: string) => {
      const res = await api.api.pustaka["resolve-doi"].$post({
        json: { doi },
      });
      const json = await res.json();
      if (!res.ok || !("resolved" in json)) {
        const msg =
          "error" in json ? json.error : "Gagal menarik metadata DOI Crossref.";
        throw new Error(msg);
      }
      return json.resolved;
    },
    onSuccess: (resolved) => {
      setDoiError(null);
      setDoiInput("");
      setEditingRefId(null);
      setFormTitle(resolved.title);
      setFormAuthors(resolved.authors.join("; "));
      setFormYear(resolved.publicationYear);
      setFormVenue(resolved.venueName);
      setFormVolume(resolved.volume ?? "");
      setFormIssue(resolved.issue ?? "");
      setFormPages(resolved.pages ?? "");
      setFormDoi(resolved.doi ?? "");
      setFormUrl(resolved.url ?? "");
      setFormMethod("");
      setFormFindings("");
      setFormGap("");
      setFormReadStatus("BELUM_DIBACA");
      setAddModeTab("manual");
    },
    onError: (err) => {
      setDoiError(
        err instanceof Error ? err.message : "Gagal memeriksa DOI di Crossref."
      );
    },
  });

  const saveRefMutation = useMutation({
    mutationFn: async () => {
      const authorsList = formAuthors
        .split(";")
        .map((a) => a.trim())
        .filter(Boolean);

      const payload = {
        chapterId: formChapterId || null,
        doi: formDoi.trim() || null,
        title: formTitle.trim(),
        authors: authorsList.length > 0 ? authorsList : ["Anonim"],
        publicationYear: Number(formYear) || currentYear,
        venueName: formVenue.trim(),
        volume: formVolume.trim() || null,
        issue: formIssue.trim() || null,
        pages: formPages.trim() || null,
        url: formUrl.trim() || null,
        methodology: formMethod.trim() || null,
        keyFindings: formFindings.trim() || null,
        researchGap: formGap.trim() || null,
        readStatus: formReadStatus,
      };

      if (editingRefId) {
        const res = await api.api.pustaka.references[":id"].$patch({
          param: { id: editingRefId },
          json: payload,
        });
        if (!res.ok) throw new Error("Gagal mengubah referensi.");
        return res.json();
      }

      const res = await api.api.pustaka.references.$post({ json: payload });
      if (!res.ok) throw new Error("Gagal menyimpan referensi.");
      return res.json();
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["pustaka"] });
      setRefModalOpen(false);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["pustaka"] });
      void queryClient.invalidateQueries({ queryKey: ["naskah"] });
    },
  });

  const quickReadStatusMutation = useMutation({
    mutationFn: async ({
      id,
      readStatus,
    }: {
      id: string;
      readStatus: ReferenceReadStatus;
    }) => {
      const res = await api.api.pustaka.references[":id"].$patch({
        param: { id },
        json: { readStatus },
      });
      if (!res.ok) throw new Error("Gagal memperbarui status baca.");
      return res.json();
    },
    onMutate: async ({ id, readStatus }) => {
      await queryClient.cancelQueries({ queryKey: ["pustaka"] });
      const prev = queryClient.getQueryData<PustakaWorkspaceDto>(["pustaka"]);
      if (prev) {
        queryClient.setQueryData<PustakaWorkspaceDto>(["pustaka"], {
          ...prev,
          references: prev.references.map((r) =>
            r.id === id ? { ...r, readStatus } : r
          ),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["pustaka"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["pustaka"] });
    },
  });

  const deleteRefMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.pustaka.references[":id"].$delete({
        param: { id },
      });
      if (!res.ok) throw new Error("Gagal menghapus referensi.");
      return res.json();
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["pustaka"] });
      const prev = queryClient.getQueryData<PustakaWorkspaceDto>(["pustaka"]);
      if (prev) {
        queryClient.setQueryData<PustakaWorkspaceDto>(["pustaka"], {
          ...prev,
          references: prev.references.filter((r) => r.id !== id),
          links: prev.links.filter(
            (l) => l.sourceReferenceId !== id && l.targetReferenceId !== id
          ),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["pustaka"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["pustaka"] });
      void queryClient.invalidateQueries({ queryKey: ["naskah"] });
    },
  });

  const handleImportFileChange = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const content = await file.text();
    setImportText(content);
    if (file.name.toLowerCase().endsWith(".ris")) {
      setImportFormat("RIS");
    } else {
      setImportFormat("BIBTEX");
    }
  };

  const importBatchMutation = useMutation({
    mutationFn: async () => {
      const res = await api.api.pustaka.import.$post({
        json: {
          format: importFormat,
          rawText: importText,
          chapterId: formChapterId || null,
        },
      });
      const json = await res.json();
      if (!res.ok || !("importedCount" in json)) {
        throw new Error(
          "error" in json ? json.error : "Gagal mengimpor berkas referensi."
        );
      }
      return json;
    },
    onSuccess: (res) => {
      setImportFeedback(`Berhasil mengimpor ${res.importedCount} referensi.`);
      window.setTimeout(() => setImportFeedback(null), 3500);
      setImportText("");
      setRefModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["pustaka"] });
      void queryClient.invalidateQueries({ queryKey: ["naskah"] });
    },
    onError: (err) => {
      setImportFeedback(
        err instanceof Error ? err.message : "Gagal mengimpor pustaka."
      );
    },
  });

  // --- Relasi Peta Jurnal ---
  const createLinkMutation = useMutation({
    mutationFn: async (payload: {
      sourceReferenceId: string;
      targetReferenceId: string;
      relationType: ReferenceRelationType;
      sharedTopicOrMethod: string;
      gapSynthesisNote: string | null;
    }) => {
      const res = await api.api.pustaka.links.$post({ json: payload });
      if (!res.ok) throw new Error("Gagal menautkan jurnal.");
      return res.json();
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["pustaka"] });
    },
  });

  const deleteLinkMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.pustaka.links[":id"].$delete({
        param: { id },
      });
      if (!res.ok) throw new Error("Gagal menghapus relasi.");
      return res.json();
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["pustaka"] });
      const prev = queryClient.getQueryData<PustakaWorkspaceDto>(["pustaka"]);
      if (prev) {
        queryClient.setQueryData<PustakaWorkspaceDto>(["pustaka"], {
          ...prev,
          links: prev.links.filter((l) => l.id !== id),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["pustaka"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["pustaka"] });
    },
  });

  // --- Generator Daftar Pustaka & Kirim ke Bab Daftar Pustaka ---
  const [bibStyle, setBibStyle] = useState<"APA_7" | "IEEE">("IEEE");
  const [insertedToChapterBanner, setInsertedToChapterBanner] = useState(false);

  const formattedBibliographyEntries = useMemo(() => {
    if (bibStyle === "APA_7") {
      const sorted = [...data.references].sort((a, b) =>
        (a.authors[0] ?? "").localeCompare(b.authors[0] ?? "", "id")
      );
      return sorted.map((ref) => formatBibliographyApa7(ref));
    }
    return data.references.map((ref, idx) =>
      formatBibliographyIeee(ref, idx + 1)
    );
  }, [bibStyle, data.references]);

  const pushToBibliographyChapterMutation = useMutation({
    mutationFn: async () => {
      if (!data.daftarPustakaChapterId) {
        throw new Error("Bab Daftar Pustaka belum tersedia.");
      }
      const markdownBody = [
        "# Daftar Pustaka",
        "",
        ...formattedBibliographyEntries,
      ].join("\n\n");

      const res = await api.api.naskah.chapters[":id"].$patch({
        param: { id: data.daftarPustakaChapterId },
        json: { contentMarkdown: markdownBody },
      });
      if (!res.ok) throw new Error("Gagal menyalin ke Bab Daftar Pustaka.");
      return res.json();
    },
    onSuccess: () => {
      setInsertedToChapterBanner(true);
      window.setTimeout(() => setInsertedToChapterBanner(false), 3000);
      void queryClient.invalidateQueries({ queryKey: ["naskah"] });
    },
  });

  const copyTextWithNotice = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedLabel(label);
    window.setTimeout(() => setCopiedLabel(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Baris Judul Ramping + 1 Tombol Ekspor & 1 Tombol Primer */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-3xl font-bold text-ink">
            Pustaka & Sintesis Literatur
          </h1>
          {copiedLabel ? (
            <span className="text-xs font-semibold text-status-ok">
              Sitasi {copiedLabel} disalin
            </span>
          ) : importFeedback ? (
            <span className="text-xs font-semibold text-ink">
              {importFeedback}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2.5">
          <div ref={exportMenuRef} className="relative">
            <Button
              variant="outline"
              size="sm"
              disabled={data.references.length === 0}
              onClick={() => setExportOpen((prev) => !prev)}
              leftIcon={<Download className="h-3.5 w-3.5" />}
              rightIcon={<ChevronDown className="h-3.5 w-3.5" />}
            >
              Ekspor
            </Button>

            {exportOpen ? (
              <div
                role="menu"
                className="brutal-panel absolute right-0 z-20 mt-1.5 w-44 bg-canvas divide-y divide-ink/20"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    triggerDownloadTextFile(
                      exportReferencesToBibtex(data.references),
                      "pustaka-skripsi.bib",
                      "application/x-bibtex;charset=utf-8"
                    );
                    setExportOpen(false);
                  }}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-ink hover:bg-surface cursor-pointer"
                >
                  <span>Format BibTeX</span>
                  <span className="font-mono-tabular text-ink-subtle">.bib</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    triggerDownloadTextFile(
                      exportReferencesToRis(data.references),
                      "pustaka-skripsi.ris",
                      "application/x-research-info-systems;charset=utf-8"
                    );
                    setExportOpen(false);
                  }}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-ink hover:bg-surface cursor-pointer"
                >
                  <span>Format RIS</span>
                  <span className="font-mono-tabular text-ink-subtle">.ris</span>
                </button>
              </div>
            ) : null}
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => openAddReferenceModal("doi")}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Tambah Referensi
          </Button>
        </div>
      </div>

      {/* Tabs menyatu dengan Strip Filter agar Tabel langsung Above the Fold */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="gap-5">
        <div className="flex flex-col gap-4">
          <TabsList
            ariaLabel="Tampilan Modul Pustaka"
            className="flex-nowrap overflow-x-auto whitespace-nowrap"
          >
            <TabsTrigger value="matriks">
              Matriks Literatur ({filteredReferences.length})
            </TabsTrigger>
            <TabsTrigger value="peta">
              Peta Relasi ({data.links.length})
            </TabsTrigger>
            <TabsTrigger value="bibliografi">Daftar Pustaka</TabsTrigger>
          </TabsList>

          {activeTab === "matriks" ? (
            <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1">
              <div className="relative min-w-[220px] flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari penulis, judul, celah…"
                  aria-label="Cari referensi pada matriks"
                  className="brutal-input h-8 w-full pl-8 pr-2.5 text-xs text-ink placeholder:text-muted"
                />
              </div>

              <select
                aria-label="Filter status baca"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="brutal-input h-8 shrink-0 px-2 text-xs font-semibold text-ink cursor-pointer"
              >
                <option value="SEMUA">Semua Status</option>
                <option value="BELUM_DIBACA">Belum Dibaca</option>
                <option value="SEDANG_DIBACA">Sedang Dibaca</option>
                <option value="SELESAI_DISINTESIS">Disintesis</option>
              </select>

              <select
                aria-label="Filter bab terkait"
                value={chapterFilter}
                onChange={(e) => setChapterFilter(e.target.value)}
                className="brutal-input h-8 w-40 shrink-0 px-2 text-xs font-semibold text-ink cursor-pointer"
              >
                <option value="SEMUA">Semua Bab</option>
                {data.chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>

              <label className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap px-1.5 text-xs font-semibold text-ink cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyRecentFiveYears}
                  onChange={(e) => setOnlyRecentFiveYears(e.target.checked)}
                  className="h-3.5 w-3.5 accent-burgundy"
                />
                <span>≤ 5 Thn</span>
              </label>
            </div>
          ) : null}
        </div>

        {/* TAB 1: MATRIKS LITERATUR TERVIRTUALISASI */}
        <TabsContent value="matriks">
          <div className="brutal-panel bg-canvas overflow-x-auto">
            <div className="min-w-[930px]">
              <div className="grid grid-cols-[minmax(200px,1.4fr)_minmax(190px,1.2fr)_minmax(160px,1fr)_280px] gap-5 items-center border-b-2 border-ink bg-surface px-4 py-3 text-xs font-bold text-ink">
                <div className="min-w-0">Penulis, Tahun & Judul</div>
                <div className="min-w-0">Metode & Temuan</div>
                <div className="min-w-0">Celah Riset</div>
                <div className="min-w-0 text-right">Status & Sitasi</div>
              </div>

              {filteredReferences.length === 0 ? (
                <div className="px-6 py-14 text-center">
                  <p className="font-display text-lg font-bold text-ink">
                    Tidak ada referensi yang sesuai filter
                  </p>
                  <p className="mt-1 text-sm text-ink-subtle">
                    Klik tombol Tambah Referensi untuk menarik DOI Crossref atau
                    mengimpor berkas BibTeX/RIS.
                  </p>
                </div>
              ) : (
                <div
                  ref={scrollContainerRef}
                  className="h-[580px] overflow-y-auto relative"
                >
                  <div
                    style={{
                      height: `${rowVirtualizer.getTotalSize()}px`,
                      width: "100%",
                      position: "relative",
                    }}
                  >
                    {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                      const ref = filteredReferences[virtualRow.index];
                      if (!ref) return null;
                      const isRecent = currentYear - ref.publicationYear <= 5;
                      const linkedChapter = ref.chapterId
                        ? chapterMap.get(ref.chapterId)
                        : null;

                      return (
                        <div
                          key={ref.id}
                          data-index={virtualRow.index}
                          ref={rowVirtualizer.measureElement}
                          style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            width: "100%",
                            transform: `translateY(${virtualRow.start}px)`,
                          }}
                          className="border-b-2 border-ink bg-canvas px-4 py-4 hover:bg-surface/50 transition-colors duration-100 ease-linear"
                        >
                          <div className="grid grid-cols-[minmax(200px,1.4fr)_minmax(190px,1.2fr)_minmax(160px,1fr)_280px] gap-5 items-start">
                            {/* Kolom 1: Penulis, Tahun & Judul */}
                            <div className="flex min-w-0 flex-col gap-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant="netral" mono>
                                  {ref.publicationYear}
                                </Badge>
                                {isRecent ? (
                                  <Badge variant="selesai">≤ 5 Thn</Badge>
                                ) : null}
                                {linkedChapter ? (
                                  <Badge variant="draf">
                                    {linkedChapter.code.replace("_", " ")}
                                  </Badge>
                                ) : null}
                              </div>
                              <p className="text-sm font-bold leading-snug text-ink break-words">
                                {ref.title}
                              </p>
                              <p className="text-xs leading-relaxed text-ink-subtle break-words">
                                {ref.authors.join("; ")} · {ref.venueName}
                              </p>
                            </div>

                            {/* Kolom 2: Metode & Temuan */}
                            <div className="flex min-w-0 flex-col gap-1.5 text-xs leading-relaxed">
                              <p className="text-ink break-words">
                                <span className="font-bold">Metode: </span>
                                <span className="text-ink-subtle">
                                  {ref.methodology ?? "-"}
                                </span>
                              </p>
                              <p className="text-ink break-words">
                                <span className="font-bold">Temuan: </span>
                                <span className="text-ink-subtle">
                                  {ref.keyFindings ?? "-"}
                                </span>
                              </p>
                            </div>

                            {/* Kolom 3: Celah Riset */}
                            <div className="min-w-0 text-xs leading-relaxed">
                              <p className="text-ink break-words">
                                {ref.researchGap ?? (
                                  <span className="text-muted">Belum diisi</span>
                                )}
                              </p>
                            </div>

                            {/* Kolom 4: Status, APA, IEEE, Edit, Hapus dalam 1 baris sejajar */}
                            <div className="flex min-w-0 flex-nowrap items-center justify-end gap-1 whitespace-nowrap">
                              <select
                                aria-label={`Status baca ${ref.title}`}
                                value={ref.readStatus}
                                onChange={(e) =>
                                  quickReadStatusMutation.mutate({
                                    id: ref.id,
                                    readStatus:
                                      e.target.value as ReferenceReadStatus,
                                  })
                                }
                                className="brutal-input h-8 w-[108px] shrink-0 px-1.5 text-[11px] font-semibold text-ink cursor-pointer"
                              >
                                <option value="BELUM_DIBACA">Belum Dibaca</option>
                                <option value="SEDANG_DIBACA">Sedang Baca</option>
                                <option value="SELESAI_DISINTESIS">
                                  Disintesis
                                </option>
                              </select>

                              <button
                                type="button"
                                onClick={() =>
                                  void copyTextWithNotice(
                                    formatInTextApa7(ref),
                                    `APA ${ref.citationKey}`
                                  )
                                }
                                className="brutal-btn-flat h-8 shrink-0 bg-canvas px-2 text-[11px] font-bold text-ink hover:bg-surface cursor-pointer"
                              >
                                APA
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  void copyTextWithNotice(
                                    formatInTextIeee(virtualRow.index + 1),
                                    `IEEE [${virtualRow.index + 1}]`
                                  )
                                }
                                className="brutal-btn-flat h-8 shrink-0 bg-canvas px-2 text-[11px] font-bold text-ink hover:bg-surface cursor-pointer"
                              >
                                IEEE
                              </button>

                              <button
                                type="button"
                                onClick={() => openEditRefModal(ref)}
                                aria-label={`Ubah referensi ${ref.title}`}
                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-transparent text-ink hover:border-ink hover:bg-surface cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => deleteRefMutation.mutate(ref.id)}
                                aria-label={`Hapus referensi ${ref.title}`}
                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-transparent text-ink hover:border-ink hover:text-burgundy cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        {/* TAB 2: PETA KETERKAITAN JURNAL */}
        <TabsContent value="peta">
          <LiteratureGraphView
            references={data.references}
            links={data.links}
            isCreatingLink={createLinkMutation.isPending}
            onCreateLink={(payload) => createLinkMutation.mutate(payload)}
            onDeleteLink={(id) => deleteLinkMutation.mutate(id)}
          />
        </TabsContent>

        {/* TAB 3: GENERATOR DAFTAR PUSTAKA */}
        <TabsContent value="bibliografi">
          <Card surface="canvas">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>Generator Daftar Pustaka</CardTitle>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant={bibStyle === "IEEE" ? "primary" : "outline"}
                    size="sm"
                    onClick={() => setBibStyle("IEEE")}
                  >
                    IEEE
                  </Button>
                  <Button
                    variant={bibStyle === "APA_7" ? "primary" : "outline"}
                    size="sm"
                    onClick={() => setBibStyle("APA_7")}
                  >
                    APA 7th
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0 sm:p-0">
              {insertedToChapterBanner ? (
                <div
                  role="status"
                  className="border-b-2 border-ink bg-surface px-6 py-3 text-xs font-bold text-status-ok"
                >
                  Daftar pustaka berhasil dimasukkan ke Bab Daftar Pustaka di
                  Ruang Naskah.
                </div>
              ) : null}

              {formattedBibliographyEntries.length === 0 ? (
                <div className="px-6 py-10 text-center text-sm text-ink-subtle">
                  Belum ada referensi untuk disusun menjadi daftar pustaka.
                </div>
              ) : (
                <ol className="divide-y divide-ink/20 px-6 py-4 text-sm leading-relaxed text-ink sm:px-7">
                  {formattedBibliographyEntries.map((entry, idx) => (
                    <li key={`bib-${idx}`} className="py-3 first:pt-1 last:pb-1">
                      {entry}
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>

            <CardFooter>
              <Button
                variant="outline"
                size="sm"
                disabled={formattedBibliographyEntries.length === 0}
                onClick={() =>
                  void copyTextWithNotice(
                    formattedBibliographyEntries.join("\n\n"),
                    `Daftar Pustaka (${bibStyle})`
                  )
                }
                leftIcon={<ClipboardCopy className="h-4 w-4" />}
              >
                Salin Daftar Pustaka
              </Button>

              <Button
                variant="primary"
                size="sm"
                disabled={
                  formattedBibliographyEntries.length === 0 ||
                  !data.daftarPustakaChapterId
                }
                isLoading={pushToBibliographyChapterMutation.isPending}
                onClick={() => pushToBibliographyChapterMutation.mutate()}
                leftIcon={<FilePlus2 className="h-4 w-4" />}
              >
                Sisipkan ke Bab Daftar Pustaka
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modal Terpadu: Tambah Referensi (DOI / Manual / Impor) atau Ubah Referensi */}
      <Modal
        open={refModalOpen}
        onClose={() => setRefModalOpen(false)}
        title={editingRefId ? "Ubah Detail Referensi" : "Tambah Referensi"}
        maxWidthClassName="max-w-2xl"
        footer={
          editingRefId || addModeTab === "manual" ? (
            <>
              <Button variant="outline" onClick={() => setRefModalOpen(false)}>
                Batal
              </Button>
              <Button
                variant="primary"
                disabled={!formTitle.trim() || !formVenue.trim()}
                isLoading={saveRefMutation.isPending}
                onClick={() => saveRefMutation.mutate()}
              >
                Simpan ke Matriks
              </Button>
            </>
          ) : addModeTab === "impor" ? (
            <>
              <Button variant="outline" onClick={() => setRefModalOpen(false)}>
                Batal
              </Button>
              <Button
                variant="primary"
                disabled={!importText.trim()}
                isLoading={importBatchMutation.isPending}
                onClick={() => importBatchMutation.mutate()}
              >
                Impor ke Matriks
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setRefModalOpen(false)}>
                Tutup
              </Button>
              <Button
                variant="primary"
                disabled={!doiInput.trim()}
                isLoading={resolveDoiMutation.isPending}
                loadingLabel="Menarik DOI…"
                onClick={() => resolveDoiMutation.mutate(doiInput)}
                leftIcon={<Search className="h-4 w-4" />}
              >
                Tarik Metadata DOI
              </Button>
            </>
          )
        }
      >
        <div className="space-y-5">
          {!editingRefId ? (
            <Tabs
              value={addModeTab}
              onValueChange={setAddModeTab}
              className="gap-5"
            >
              <TabsList ariaLabel="Metode penambahan referensi">
                <TabsTrigger value="doi">Tarik DOI Crossref</TabsTrigger>
                <TabsTrigger value="manual">Input Manual</TabsTrigger>
                <TabsTrigger value="impor">Impor .bib / .ris</TabsTrigger>
              </TabsList>

              <TabsContent value="doi">
                <div className="space-y-4 py-2">
                  <Input
                    label="Kode DOI atau Tautan Artikel"
                    value={doiInput}
                    onChange={(e) => setDoiInput(e.target.value)}
                    placeholder="Contoh: 10.1145/3580305.3599372"
                    errorMessage={doiError ?? undefined}
                    className="font-mono-tabular"
                  />
                  <p className="text-xs leading-relaxed text-ink-subtle">
                    Metadata judul, penulis, tahun, dan jurnal akan diisikan
                    otomatis ke formulir Input Manual untuk Anda lengkapi
                    sebelum disimpan.
                  </p>
                </div>
              </TabsContent>

              <TabsContent value="manual">
                <ReferenceManualFields
                  chapters={data.chapters}
                  formTitle={formTitle}
                  setFormTitle={setFormTitle}
                  formAuthors={formAuthors}
                  setFormAuthors={setFormAuthors}
                  formYear={formYear}
                  setFormYear={setFormYear}
                  formVenue={formVenue}
                  setFormVenue={setFormVenue}
                  formVolume={formVolume}
                  setFormVolume={setFormVolume}
                  formPages={formPages}
                  setFormPages={setFormPages}
                  formDoi={formDoi}
                  setFormDoi={setFormDoi}
                  formChapterId={formChapterId}
                  setFormChapterId={setFormChapterId}
                  formReadStatus={formReadStatus}
                  setFormReadStatus={setFormReadStatus}
                  formUrl={formUrl}
                  setFormUrl={setFormUrl}
                  formMethod={formMethod}
                  setFormMethod={setFormMethod}
                  formFindings={formFindings}
                  setFormFindings={setFormFindings}
                  formGap={formGap}
                  setFormGap={setFormGap}
                />
              </TabsContent>

              <TabsContent value="impor">
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <SelectField
                      label="Format Berkas"
                      value={importFormat}
                      onChange={(e) =>
                        setImportFormat(e.target.value as "BIBTEX" | "RIS")
                      }
                      options={[
                        { value: "BIBTEX", label: "BibTeX (.bib)" },
                        { value: "RIS", label: "RIS (.ris)" },
                      ]}
                    />

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="bib-file-upload"
                        className="text-xs font-bold text-ink"
                      >
                        Pilih Berkas Lokal
                      </label>
                      <input
                        id="bib-file-upload"
                        type="file"
                        accept=".bib,.ris,.txt"
                        onChange={handleImportFileChange}
                        className="brutal-input min-h-10 px-2.5 py-1.5 text-xs text-ink file:mr-2 file:border-0 file:bg-surface file:px-2 file:py-1 file:font-semibold"
                      />
                    </div>
                  </div>

                  <Textarea
                    label="Isi Teks BibTeX atau RIS"
                    rows={7}
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder="@article{lin2024awq, title={AWQ: Activation-aware Weight Quantization...}, author={Lin, Ji and Tang, Jiaming}, year={2024}, journal={MLSys}}"
                  />
                </div>
              </TabsContent>
            </Tabs>
          ) : (
            <ReferenceManualFields
              chapters={data.chapters}
              formTitle={formTitle}
              setFormTitle={setFormTitle}
              formAuthors={formAuthors}
              setFormAuthors={setFormAuthors}
              formYear={formYear}
              setFormYear={setFormYear}
              formVenue={formVenue}
              setFormVenue={setFormVenue}
              formVolume={formVolume}
              setFormVolume={setFormVolume}
              formPages={formPages}
              setFormPages={setFormPages}
              formDoi={formDoi}
              setFormDoi={setFormDoi}
              formChapterId={formChapterId}
              setFormChapterId={setFormChapterId}
              formReadStatus={formReadStatus}
              setFormReadStatus={setFormReadStatus}
              formUrl={formUrl}
              setFormUrl={setFormUrl}
              formMethod={formMethod}
              setFormMethod={setFormMethod}
              formFindings={formFindings}
              setFormFindings={setFormFindings}
              formGap={formGap}
              setFormGap={setFormGap}
            />
          )}
        </div>
      </Modal>
    </div>
  );
}

function ReferenceManualFields({
  chapters,
  formTitle,
  setFormTitle,
  formAuthors,
  setFormAuthors,
  formYear,
  setFormYear,
  formVenue,
  setFormVenue,
  formVolume,
  setFormVolume,
  formPages,
  setFormPages,
  formDoi,
  setFormDoi,
  formChapterId,
  setFormChapterId,
  formReadStatus,
  setFormReadStatus,
  formUrl,
  setFormUrl,
  formMethod,
  setFormMethod,
  formFindings,
  setFormFindings,
  formGap,
  setFormGap,
}: {
  chapters: PustakaWorkspaceDto["chapters"];
  formTitle: string;
  setFormTitle: (v: string) => void;
  formAuthors: string;
  setFormAuthors: (v: string) => void;
  formYear: number;
  setFormYear: (v: number) => void;
  formVenue: string;
  setFormVenue: (v: string) => void;
  formVolume: string;
  setFormVolume: (v: string) => void;
  formPages: string;
  setFormPages: (v: string) => void;
  formDoi: string;
  setFormDoi: (v: string) => void;
  formChapterId: string;
  setFormChapterId: (v: string) => void;
  formReadStatus: ReferenceReadStatus;
  setFormReadStatus: (v: ReferenceReadStatus) => void;
  formUrl: string;
  setFormUrl: (v: string) => void;
  formMethod: string;
  setFormMethod: (v: string) => void;
  formFindings: string;
  setFormFindings: (v: string) => void;
  formGap: string;
  setFormGap: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3.5">
      <Input
        label="Judul Artikel / Buku"
        required
        value={formTitle}
        onChange={(e) => setFormTitle(e.target.value)}
      />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <Input
            label="Penulis (Pisahkan dengan titik koma ;)"
            required
            value={formAuthors}
            onChange={(e) => setFormAuthors(e.target.value)}
            placeholder="Wijaya, Sari; Pratama, Raka"
          />
        </div>
        <Input
          label="Tahun Terbit"
          type="number"
          required
          value={formYear}
          onChange={(e) => setFormYear(Number(e.target.value))}
          className="font-mono-tabular"
        />
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <Input
            label="Jurnal / Konferensi"
            required
            value={formVenue}
            onChange={(e) => setFormVenue(e.target.value)}
          />
        </div>
        <Input
          label="Volume / Issue"
          value={formVolume}
          onChange={(e) => setFormVolume(e.target.value)}
          placeholder="14"
        />
        <Input
          label="Halaman"
          value={formPages}
          onChange={(e) => setFormPages(e.target.value)}
          placeholder="112-125"
        />
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <Input
          label="DOI"
          value={formDoi}
          onChange={(e) => setFormDoi(e.target.value)}
          placeholder="10.1109/..."
          className="font-mono-tabular"
        />
        <SelectField
          label="Bab Terkait"
          value={formChapterId}
          onChange={(e) => setFormChapterId(e.target.value)}
          options={[
            { value: "", label: "Belum Ditentukan" },
            ...chapters.map((c) => ({
              value: c.id,
              label: c.title,
            })),
          ]}
        />
        <SelectField
          label="Status Baca"
          value={formReadStatus}
          onChange={(e) =>
            setFormReadStatus(e.target.value as ReferenceReadStatus)
          }
          options={[
            { value: "BELUM_DIBACA", label: "Belum Dibaca" },
            { value: "SEDANG_DIBACA", label: "Sedang Dibaca" },
            { value: "SELESAI_DISINTESIS", label: "Selesai Disintesis" },
          ]}
        />
      </div>

      <Input
        label="URL Sumber"
        value={formUrl}
        onChange={(e) => setFormUrl(e.target.value)}
        placeholder="https://..."
      />

      <Textarea
        label="Metode yang Digunakan"
        rows={2}
        value={formMethod}
        onChange={(e) => setFormMethod(e.target.value)}
      />

      <Textarea
        label="Temuan Utama"
        rows={2}
        value={formFindings}
        onChange={(e) => setFormFindings(e.target.value)}
      />

      <Textarea
        label="Celah Riset (Research Gap)"
        rows={2}
        value={formGap}
        onChange={(e) => setFormGap(e.target.value)}
      />
    </div>
  );
}
