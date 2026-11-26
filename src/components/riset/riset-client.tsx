"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CheckSquare,
  Edit3,
  Minus,
  Plus,
  Save,
  Square,
  Trash2,
  UserCheck,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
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
import type {
  InitialResearchAsset,
  SupervisorAlignmentItem,
} from "@/db/schema";
import { api } from "@/lib/rpc";
import type {
  RisetWorkspaceDto,
  SerializedResearchVariable,
  SerializedSupervisor,
  WorkspaceOverviewDto,
} from "@/server/queries";

const ASSET_CATEGORY_LABELS: Record<InitialResearchAsset["category"], string> =
  {
    RISET_SEBELUMNYA: "Riset Sebelumnya",
    PROYEK: "Proyek Teknis",
    STUDI_KASUS_MAGANG: "Studi Kasus Magang",
    TECH_STACK: "Tech Stack",
  };

const VARIABLE_ROLE_LABELS: Record<SerializedResearchVariable["role"], string> =
  {
    INDEPENDEN: "Independen",
    DEPENDEN: "Dependen",
    MODERASI: "Moderasi",
    MEDIASI: "Mediasi",
    KONTROL: "Kontrol",
  };

const EVALUATION_METHOD_LABELS: Record<
  SerializedResearchVariable["evaluationMethod"],
  string
> = {
  BENCHMARK_PERFORMA: "Benchmark Performa",
  KOMPARASI_ALGORITMA: "Komparasi Algoritma",
  USABILITY_TESTING_SUS: "Usability Testing (SUS)",
  STUDI_KASUS: "Studi Kasus",
  EKSPERIMEN_KONTROL: "Eksperimen Kontrol",
  SURVEI_KUANTITATIF: "Survei Kuantitatif",
};

function linesToArray(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function RisetClient({
  initialData,
  initialTab = "kanvas",
}: {
  initialData: RisetWorkspaceDto;
  initialTab?: string;
}) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState(
    ["kanvas", "variabel", "pembimbing"].includes(initialTab)
      ? initialTab
      : "kanvas"
  );

  useEffect(() => {
    if (["kanvas", "variabel", "pembimbing"].includes(initialTab)) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const risetQuery = useQuery({
    queryKey: ["riset"],
    queryFn: async () => {
      const res = await api.api.riset.$get();
      if (!res.ok) {
        throw new Error("Gagal memuat data Fondasi Riset.");
      }
      return res.json();
    },
    initialData,
  });

  const data = risetQuery.data;

  // --- State Kanvas Validasi Topik ---
  const [title, setTitle] = useState(data.project.validatedTitle);
  const [subtitle, setSubtitle] = useState(data.project.workingSubtitle ?? "");
  const [targetDate, setTargetDate] = useState(
    data.project.targetDefenseDate
      ? data.project.targetDefenseDate.slice(0, 10)
      : ""
  );
  const [assets, setAssets] = useState<InitialResearchAsset[]>(
    data.project.initialAssets
  );
  const [problemsText, setProblemsText] = useState(
    data.project.problemStatements.join("\n")
  );
  const [objectivesText, setObjectivesText] = useState(
    data.project.researchObjectives.join("\n")
  );
  const [limitationsText, setLimitationsText] = useState(
    data.project.scopeLimitations.join("\n")
  );

  const [newAssetCategory, setNewAssetCategory] =
    useState<InitialResearchAsset["category"]>("RISET_SEBELUMNYA");
  const [newAssetLabel, setNewAssetLabel] = useState("");
  const [newAssetSummary, setNewAssetSummary] = useState("");
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  // --- Indikator Kelengkapan Validasi ---
  const validationChecks = useMemo(() => {
    const problems = linesToArray(problemsText);
    const objectives = linesToArray(objectivesText);
    const limitations = linesToArray(limitationsText);
    return [
      {
        label: "Judul spesifik minimal 20 karakter",
        passed: title.trim().length >= 20,
      },
      {
        label: "Minimal 1 modal awal riset atau proyek",
        passed: assets.length >= 1,
      },
      {
        label: "Minimal 1 rumusan masalah",
        passed: problems.length >= 1,
      },
      {
        label: "Minimal 1 tujuan penelitian",
        passed: objectives.length >= 1,
      },
      {
        label: "Minimal 1 batasan masalah",
        passed: limitations.length >= 1,
      },
    ];
  }, [assets.length, limitationsText, objectivesText, problemsText, title]);

  const validationScore = Math.round(
    (validationChecks.filter((c) => c.passed).length /
      validationChecks.length) *
      100
  );

  const updateProjectMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        validatedTitle: title.trim(),
        workingSubtitle: subtitle.trim() || null,
        initialAssets: assets,
        problemStatements: linesToArray(problemsText),
        researchObjectives: linesToArray(objectivesText),
        scopeLimitations: linesToArray(limitationsText),
        targetDefenseDate: targetDate
          ? new Date(targetDate).toISOString()
          : null,
      };
      const res = await api.api.riset.project.$patch({ json: payload });
      if (!res.ok) {
        throw new Error("Gagal menyimpan Kanvas Validasi Topik.");
      }
      return { payload };
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["riset"] });
      await queryClient.cancelQueries({ queryKey: ["workspace", "overview"] });
      const prevRiset = queryClient.getQueryData<RisetWorkspaceDto>(["riset"]);
      const prevOverview = queryClient.getQueryData<WorkspaceOverviewDto>([
        "workspace",
        "overview",
      ]);

      if (prevRiset) {
        queryClient.setQueryData<RisetWorkspaceDto>(["riset"], {
          ...prevRiset,
          project: {
            ...prevRiset.project,
            validatedTitle: title.trim(),
            workingSubtitle: subtitle.trim() || null,
            initialAssets: assets,
            problemStatements: linesToArray(problemsText),
            researchObjectives: linesToArray(objectivesText),
            scopeLimitations: linesToArray(limitationsText),
          },
        });
      }

      if (prevOverview) {
        queryClient.setQueryData<WorkspaceOverviewDto>(
          ["workspace", "overview"],
          {
            ...prevOverview,
            project: {
              ...prevOverview.project,
              validatedTitle: title.trim(),
              workingSubtitle: subtitle.trim() || null,
            },
          }
        );
      }

      setSaveBanner("Perubahan kanvas validasi tersimpan.");
      return { prevRiset, prevOverview };
    },
    onError: (_err, _vars, ctx) => {
      setSaveBanner("Gagal menyimpan perubahan. Periksa kembali isian Anda.");
      if (ctx?.prevRiset) {
        queryClient.setQueryData(["riset"], ctx.prevRiset);
      }
      if (ctx?.prevOverview) {
        queryClient.setQueryData(["workspace", "overview"], ctx.prevOverview);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["riset"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  const handleAddAsset = () => {
    if (!newAssetLabel.trim()) return;
    const item: InitialResearchAsset = {
      id: `ast-${Date.now()}`,
      category: newAssetCategory,
      label: newAssetLabel.trim(),
      summary: newAssetSummary.trim(),
    };
    setAssets((prev) => [...prev, item]);
    setNewAssetLabel("");
    setNewAssetSummary("");
  };

  // --- State & Mutasi Matriks Variabel ---
  const [varModalOpen, setVarModalOpen] = useState(false);
  const [editingVarId, setEditingVarId] = useState<string | null>(null);
  const [varObjective, setVarObjective] = useState("");
  const [varName, setVarName] = useState("");
  const [varRole, setVarRole] =
    useState<SerializedResearchVariable["role"]>("INDEPENDEN");
  const [varMethod, setVarMethod] =
    useState<SerializedResearchVariable["evaluationMethod"]>(
      "BENCHMARK_PERFORMA"
    );
  const [varMetric, setVarMetric] = useState("");
  const [varTool, setVarTool] = useState("");

  const openNewVariableModal = () => {
    const defaultObj = linesToArray(objectivesText)[0] ?? "";
    setEditingVarId(null);
    setVarObjective(defaultObj);
    setVarName("");
    setVarRole("INDEPENDEN");
    setVarMethod("BENCHMARK_PERFORMA");
    setVarMetric("");
    setVarTool("");
    setVarModalOpen(true);
  };

  const openEditVariableModal = (item: SerializedResearchVariable) => {
    setEditingVarId(item.id);
    setVarObjective(item.objectiveRef);
    setVarName(item.variableName);
    setVarRole(item.role);
    setVarMethod(item.evaluationMethod);
    setVarMetric(item.successMetric);
    setVarTool(item.measurementTool ?? "");
    setVarModalOpen(true);
  };

  const saveVariableMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        objectiveRef: varObjective.trim(),
        variableName: varName.trim(),
        role: varRole,
        evaluationMethod: varMethod,
        successMetric: varMetric.trim(),
        measurementTool: varTool.trim() || null,
      };

      if (editingVarId) {
        const res = await api.api.riset.variables[":id"].$patch({
          param: { id: editingVarId },
          json: payload,
        });
        if (!res.ok) throw new Error("Gagal mengubah variabel.");
        return res.json();
      }

      const res = await api.api.riset.variables.$post({ json: payload });
      if (!res.ok) throw new Error("Gagal menambah variabel.");
      return res.json();
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["riset"] });
      const prev = queryClient.getQueryData<RisetWorkspaceDto>(["riset"]);
      if (prev) {
        if (editingVarId) {
          queryClient.setQueryData<RisetWorkspaceDto>(["riset"], {
            ...prev,
            variables: prev.variables.map((v) =>
              v.id === editingVarId
                ? {
                    ...v,
                    objectiveRef: varObjective.trim(),
                    variableName: varName.trim(),
                    role: varRole,
                    evaluationMethod: varMethod,
                    successMetric: varMetric.trim(),
                    measurementTool: varTool.trim() || null,
                  }
                : v
            ),
          });
        } else {
          const tempVar: SerializedResearchVariable = {
            id: `temp-${Date.now()}`,
            projectId: prev.project.id,
            objectiveRef: varObjective.trim(),
            variableName: varName.trim(),
            role: varRole,
            evaluationMethod: varMethod,
            successMetric: varMetric.trim(),
            measurementTool: varTool.trim() || null,
            sortOrder: prev.variables.length + 1,
          };
          queryClient.setQueryData<RisetWorkspaceDto>(["riset"], {
            ...prev,
            variables: [...prev.variables, tempVar],
          });
        }
      }
      setVarModalOpen(false);
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["riset"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["riset"] });
    },
  });

  const deleteVariableMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.riset.variables[":id"].$delete({
        param: { id },
      });
      if (!res.ok) throw new Error("Gagal menghapus variabel.");
      return res.json();
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["riset"] });
      const prev = queryClient.getQueryData<RisetWorkspaceDto>(["riset"]);
      if (prev) {
        queryClient.setQueryData<RisetWorkspaceDto>(["riset"], {
          ...prev,
          variables: prev.variables.filter((v) => v.id !== id),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["riset"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["riset"] });
    },
  });

  // --- State & Mutasi Direktori Pembimbing ---
  const [supModalOpen, setSupModalOpen] = useState(false);
  const [editingSupId, setEditingSupId] = useState<string | null>(null);
  const [supName, setSupName] = useState("");
  const [supNidn, setSupNidn] = useState("");
  const [supRole, setSupRole] = useState("Pembimbing 1");
  const [supInterests, setSupInterests] = useState("");
  const [supCommStyle, setSupCommStyle] = useState("");
  const [supCitation, setSupCitation] = useState<"IEEE" | "APA_7">("IEEE");
  const [supTechPref, setSupTechPref] = useState("");
  const [supFitScore, setSupFitScore] = useState(85);
  const [supChecklistText, setSupChecklistText] = useState("");

  const openNewSupervisorModal = () => {
    setEditingSupId(null);
    setSupName("");
    setSupNidn("");
    setSupRole("Pembimbing 1");
    setSupInterests("");
    setSupCommStyle("");
    setSupCitation("IEEE");
    setSupTechPref("");
    setSupFitScore(85);
    setSupChecklistText(
      "Topik sesuai peta jalan riset laboratorium\nMetrik evaluasi terukur"
    );
    setSupModalOpen(true);
  };

  const openEditSupervisorModal = (sup: SerializedSupervisor) => {
    setEditingSupId(sup.id);
    setSupName(sup.fullName);
    setSupNidn(sup.nidnOrNip ?? "");
    setSupRole(sup.roleLabel);
    setSupInterests(sup.researchInterests.join(", "));
    setSupCommStyle(sup.communicationStyle);
    setSupCitation(sup.preferredCitationStyle);
    setSupTechPref(sup.technicalPreferences ?? "");
    setSupFitScore(sup.fitScore);
    setSupChecklistText(
      sup.alignmentChecklist.map((c) => c.criterion).join("\n")
    );
    setSupModalOpen(true);
  };

  const saveSupervisorMutation = useMutation({
    mutationFn: async () => {
      const checklistItems: SupervisorAlignmentItem[] = linesToArray(
        supChecklistText
      ).map((criterion, idx) => ({
        id: `chk-${idx + 1}`,
        criterion,
        isAligned: true,
        note: "",
      }));

      const payload = {
        fullName: supName.trim(),
        nidnOrNip: supNidn.trim() || null,
        roleLabel: supRole.trim(),
        researchInterests: supInterests
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        communicationStyle: supCommStyle.trim(),
        preferredCitationStyle: supCitation,
        technicalPreferences: supTechPref.trim() || null,
        alignmentChecklist: checklistItems,
        fitScore: Number(supFitScore) || 80,
        isActiveAdvisor: true,
      };

      if (editingSupId) {
        const res = await api.api.riset.supervisors[":id"].$patch({
          param: { id: editingSupId },
          json: payload,
        });
        if (!res.ok) throw new Error("Gagal memperbarui pembimbing.");
        return res.json();
      }

      const res = await api.api.riset.supervisors.$post({ json: payload });
      if (!res.ok) throw new Error("Gagal menambah pembimbing.");
      return res.json();
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["riset"] });
      const prev = queryClient.getQueryData<RisetWorkspaceDto>(["riset"]);
      setSupModalOpen(false);
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["riset"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["riset"] });
      void queryClient.invalidateQueries({ queryKey: ["bimbingan"] });
    },
  });

  const toggleAlignmentMutation = useMutation({
    mutationFn: async ({
      supId,
      alignmentChecklist,
    }: {
      supId: string;
      alignmentChecklist: SupervisorAlignmentItem[];
    }) => {
      const res = await api.api.riset.supervisors[":id"].$patch({
        param: { id: supId },
        json: { alignmentChecklist },
      });
      if (!res.ok) throw new Error("Gagal mengubah checklist keselarasan.");
      return res.json();
    },
    onMutate: async ({ supId, alignmentChecklist }) => {
      await queryClient.cancelQueries({ queryKey: ["riset"] });
      const prev = queryClient.getQueryData<RisetWorkspaceDto>(["riset"]);
      if (prev) {
        queryClient.setQueryData<RisetWorkspaceDto>(["riset"], {
          ...prev,
          supervisors: prev.supervisors.map((s) =>
            s.id === supId ? { ...s, alignmentChecklist } : s
          ),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["riset"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["riset"] });
    },
  });

  const deleteSupervisorMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.riset.supervisors[":id"].$delete({
        param: { id },
      });
      if (!res.ok) throw new Error("Gagal menghapus pembimbing.");
      return res.json();
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["riset"] });
      const prev = queryClient.getQueryData<RisetWorkspaceDto>(["riset"]);
      if (prev) {
        queryClient.setQueryData<RisetWorkspaceDto>(["riset"], {
          ...prev,
          supervisors: prev.supervisors.filter((s) => s.id !== id),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["riset"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["riset"] });
      void queryClient.invalidateQueries({ queryKey: ["bimbingan"] });
    },
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink">
            Fondasi Riset
          </h1>
          <p className="mt-1 text-sm text-ink-subtle">
            Rumusan masalah, matriks variabel, dan keselarasan pembimbing.
          </p>
        </div>

        <Badge variant={validationScore === 100 ? "selesai" : "menunggu"} mono>
          Kesiapan Topik {validationScore}%
        </Badge>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList ariaLabel="Sub-modul Fondasi Riset">
          <TabsTrigger value="kanvas">Kanvas Validasi</TabsTrigger>
          <TabsTrigger value="variabel">
            Matriks Variabel ({data.variables.length})
          </TabsTrigger>
          <TabsTrigger value="pembimbing">
            Dosen Pembimbing ({data.supervisors.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: KANVAS VALIDASI TOPIK */}
        <TabsContent value="kanvas">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <Card surface="canvas" className="lg:col-span-8">
              <CardHeader>
                <CardTitle>Rumusan Inti & Batasan Skripsi</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                {saveBanner ? (
                  <div
                    role="status"
                    className="brutal-panel bg-surface px-4 py-2.5 text-xs font-semibold text-ink"
                  >
                    {saveBanner}
                  </div>
                ) : null}

                <Input
                  label="Judul Skripsi Tervalidasi"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Optimasi Latensi Inferensi Model Bahasa Ringan pada Perangkat Tepi"
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <Input
                      label="Subjudul / Objek Evaluasi"
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      placeholder="Evaluasi throughput dan akurasi pada korpus Bahasa Indonesia"
                    />
                  </div>
                  <Input
                    label="Target Tanggal Sidang"
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="font-mono-tabular"
                  />
                </div>

                <Textarea
                  label="Rumusan Masalah (Satu poin per baris)"
                  rows={4}
                  value={problemsText}
                  onChange={(e) => setProblemsText(e.target.value)}
                  placeholder="Seberapa besar penurunan latensi p95 yang dihasilkan metode X?"
                />

                <Textarea
                  label="Tujuan Penelitian (Satu poin per baris)"
                  rows={4}
                  value={objectivesText}
                  onChange={(e) => setObjectivesText(e.target.value)}
                  placeholder="Mengukur selisih penggunaan memori puncak antara metode dasar dan metode usulan."
                />

                <Textarea
                  label="Batasan Masalah (Satu poin per baris)"
                  rows={3}
                  value={limitationsText}
                  onChange={(e) => setLimitationsText(e.target.value)}
                  placeholder="Pengujian dibatasi pada perangkat CPU tanpa akselerator GPU diskrit."
                />
              </CardContent>
              <CardFooter>
                <span className="text-xs text-ink-subtle">
                  Pastikan rumusan dan tujuan selaras
                </span>
                <Button
                  variant="primary"
                  isLoading={updateProjectMutation.isPending}
                  loadingLabel="Menyimpan…"
                  onClick={() => updateProjectMutation.mutate()}
                  leftIcon={<Save className="h-4 w-4" />}
                >
                  Simpan Kanvas
                </Button>
              </CardFooter>
            </Card>

            <Card surface="canvas" className="lg:col-span-4">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>Skor Kesiapan Topik</CardTitle>
                  <span className="font-mono-tabular text-sm font-bold text-ink">
                    {validationScore}%
                  </span>
                </div>
              </CardHeader>

              <CardContent className="flex flex-col gap-6">
                {/* Checklist Editorial Tenang tanpa tumpukan badge */}
                <div className="space-y-3">
                  <div className="h-2.5 w-full border-2 border-ink bg-surface">
                    <div
                      className={
                        validationScore === 100
                          ? "h-full bg-status-ok"
                          : "h-full bg-burgundy"
                      }
                      style={{ width: `${validationScore}%` }}
                    />
                  </div>

                  <ul className="divide-y divide-ink/20 border-b-2 border-ink">
                    {validationChecks.map((chk) => (
                      <li
                        key={chk.label}
                        className="flex items-center gap-2.5 py-2.5 text-xs"
                      >
                        {chk.passed ? (
                          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center bg-ink text-canvas">
                            <Check className="h-3 w-3" aria-hidden="true" />
                          </span>
                        ) : (
                          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center border border-ink text-muted">
                            <Minus className="h-3 w-3" aria-hidden="true" />
                          </span>
                        )}
                        <span
                          className={
                            chk.passed
                              ? "font-medium text-ink"
                              : "text-ink-subtle"
                          }
                        >
                          {chk.label}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Daftar Modal Awal tanpa kotak bersarang */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-ink">
                    Modal Awal Riset ({assets.length})
                  </h4>

                  {assets.length > 0 ? (
                    <div className="divide-y-2 divide-ink border-y-2 border-ink">
                      {assets.map((ast) => (
                        <div
                          key={ast.id}
                          className="flex items-start justify-between gap-3 py-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <Badge variant="draf">
                              {ASSET_CATEGORY_LABELS[ast.category]}
                            </Badge>
                            <p className="text-sm font-bold text-ink">
                              {ast.label}
                            </p>
                            {ast.summary ? (
                              <p className="text-xs text-ink-subtle">
                                {ast.summary}
                              </p>
                            ) : null}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setAssets((prev) =>
                                prev.filter((item) => item.id !== ast.id)
                              )
                            }
                            aria-label={`Hapus modal awal ${ast.label}`}
                            className="p-1 text-ink-subtle hover:text-burgundy cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-ink-subtle">
                      Belum ada modal awal riset tercatat.
                    </p>
                  )}
                </div>

                {/* Form Tambah Modal Awal datar */}
                <div className="space-y-3 border-t-2 border-ink pt-4">
                  <p className="text-xs font-bold text-ink">
                    Tambah Modal Awal
                  </p>
                  <SelectField
                    label="Kategori"
                    value={newAssetCategory}
                    onChange={(e) =>
                      setNewAssetCategory(
                        e.target.value as InitialResearchAsset["category"]
                      )
                    }
                    options={[
                      {
                        value: "RISET_SEBELUMNYA",
                        label: "Riset Sebelumnya",
                      },
                      { value: "PROYEK", label: "Proyek Teknis" },
                      {
                        value: "STUDI_KASUS_MAGANG",
                        label: "Studi Kasus Magang",
                      },
                      { value: "TECH_STACK", label: "Tech Stack" },
                    ]}
                  />
                  <Input
                    label="Nama Aset / Pengalaman"
                    value={newAssetLabel}
                    onChange={(e) => setNewAssetLabel(e.target.value)}
                    placeholder="Contoh: Pipeline ONNX Runtime"
                  />
                  <Input
                    label="Catatan Singkat"
                    value={newAssetSummary}
                    onChange={(e) => setNewAssetSummary(e.target.value)}
                    placeholder="Relevan untuk Bab III & IV"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleAddAsset}
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                    className="w-full"
                  >
                    Tambah ke Daftar
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 2: MATRIKS VARIABEL & ALAT UKUR */}
        <TabsContent value="variabel">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold text-ink">
                Matriks Variabel & Alat Ukur
              </h2>
              <Button
                variant="primary"
                size="sm"
                onClick={openNewVariableModal}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Tambah Variabel
              </Button>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tujuan Penelitian</TableHead>
                  <TableHead>Variabel</TableHead>
                  <TableHead>Peran</TableHead>
                  <TableHead>Metode Evaluasi</TableHead>
                  <TableHead>Metrik & Alat Ukur</TableHead>
                  <TableHead>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.variables.length === 0 ? (
                  <TableEmptyState
                    colSpan={6}
                    title="Belum ada variabel penelitian"
                    description="Tambahkan variabel dan indikator evaluasi terukur untuk memperkuat Bab III."
                    action={
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={openNewVariableModal}
                      >
                        Buat Variabel Pertama
                      </Button>
                    }
                  />
                ) : (
                  data.variables.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="max-w-xs text-xs text-ink-subtle">
                        {item.objectiveRef}
                      </TableCell>
                      <TableCell className="font-bold text-ink">
                        {item.variableName}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            item.role === "DEPENDEN"
                              ? "kritis"
                              : item.role === "INDEPENDEN"
                                ? "menunggu"
                                : "draf"
                          }
                        >
                          {VARIABLE_ROLE_LABELS[item.role]}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-medium">
                        {EVALUATION_METHOD_LABELS[item.evaluationMethod]}
                      </TableCell>
                      <TableCell>
                        <p className="text-sm font-semibold text-ink">
                          {item.successMetric}
                        </p>
                        {item.measurementTool ? (
                          <p className="mt-0.5 text-xs text-ink-subtle">
                            Alat ukur: {item.measurementTool}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() => openEditVariableModal(item)}
                            aria-label={`Ubah variabel ${item.variableName}`}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() =>
                              deleteVariableMutation.mutate(item.id)
                            }
                            aria-label={`Hapus variabel ${item.variableName}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* TAB 3: DIREKTORI & KECOCOKAN PEMBIMBING */}
        <TabsContent value="pembimbing">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold text-ink">
                Dosen Pembimbing
              </h2>
              <Button
                variant="primary"
                size="sm"
                onClick={openNewSupervisorModal}
                leftIcon={<UserCheck className="h-4 w-4" />}
              >
                Tambah Pembimbing
              </Button>
            </div>

            {data.supervisors.length === 0 ? (
              <Card surface="canvas" padded>
                <div className="py-6 text-center flex flex-col items-center gap-2">
                  <p className="font-display text-lg font-bold text-ink">
                    Belum ada profil dosen pembimbing
                  </p>
                  <p className="max-w-md text-sm text-ink-subtle">
                    Catat dosen pembimbing beserta preferensi komunikasi dan
                    gaya sitasinya.
                  </p>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={openNewSupervisorModal}
                    className="mt-2"
                  >
                    Tambah Pembimbing Pertama
                  </Button>
                </div>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {data.supervisors.map((sup) => (
                  <Card key={sup.id} surface="canvas" className="flex flex-col">
                    <CardHeader>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="kritis">{sup.roleLabel}</Badge>
                            <Badge variant="netral" mono>
                              Sitasi{" "}
                              {sup.preferredCitationStyle === "APA_7"
                                ? "APA 7th"
                                : "IEEE"}
                            </Badge>
                          </div>
                          <CardTitle className="mt-2">{sup.fullName}</CardTitle>
                          {sup.nidnOrNip ? (
                            <p className="font-mono-tabular mt-0.5 text-xs text-ink-subtle">
                              NIP/NIDN: {sup.nidnOrNip}
                            </p>
                          ) : null}
                        </div>
                        <Badge variant="selesai" mono>
                          Kecocokan {sup.fitScore}%
                        </Badge>
                      </div>
                    </CardHeader>

                    <CardContent className="flex-1 flex flex-col gap-4 text-sm">
                      <div>
                        <p className="text-xs font-bold text-ink">
                          Minat Riset Utama
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {sup.researchInterests.map((interest) => (
                            <Badge key={interest} variant="draf">
                              {interest}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      <div className="border-t-2 border-ink pt-3">
                        <p className="text-xs font-bold text-ink">
                          Gaya Komunikasi & Jadwal
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-ink-subtle">
                          {sup.communicationStyle}
                        </p>
                      </div>

                      {sup.technicalPreferences ? (
                        <div className="border-t-2 border-ink pt-3">
                          <p className="text-xs font-bold text-ink">
                            Preferensi Teknis
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-ink-subtle">
                            {sup.technicalPreferences}
                          </p>
                        </div>
                      ) : null}

                      {sup.alignmentChecklist.length > 0 ? (
                        <div className="border-t-2 border-ink pt-4">
                          <p className="text-xs font-bold text-ink">
                            Checklist Keselarasan Topik
                          </p>
                          <ul className="mt-2.5 divide-y divide-ink/20">
                            {sup.alignmentChecklist.map((chk) => (
                              <li key={chk.id} className="py-2 first:pt-0 last:pb-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const updatedList =
                                      sup.alignmentChecklist.map((item) =>
                                        item.id === chk.id
                                          ? {
                                              ...item,
                                              isAligned: !item.isAligned,
                                            }
                                          : item
                                      );
                                    toggleAlignmentMutation.mutate({
                                      supId: sup.id,
                                      alignmentChecklist: updatedList,
                                    });
                                  }}
                                  className="flex w-full items-start gap-2.5 text-left text-xs cursor-pointer"
                                >
                                  {chk.isAligned ? (
                                    <CheckSquare
                                      className="mt-0.5 h-4 w-4 shrink-0 text-ink"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <Square
                                      className="mt-0.5 h-4 w-4 shrink-0 text-muted"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span
                                    className={
                                      chk.isAligned
                                        ? "font-semibold text-ink"
                                        : "text-ink-subtle"
                                    }
                                  >
                                    {chk.criterion}
                                  </span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </CardContent>

                    <CardFooter>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditSupervisorModal(sup)}
                        leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                      >
                        Ubah Profil
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteSupervisorMutation.mutate(sup.id)}
                        leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                      >
                        Hapus
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Modal Tambah/Ubah Variabel */}
      <Modal
        open={varModalOpen}
        onClose={() => setVarModalOpen(false)}
        title={
          editingVarId
            ? "Ubah Variabel Penelitian"
            : "Tambah Variabel & Alat Ukur"
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setVarModalOpen(false)}>
              Batal
            </Button>
            <Button
              variant="primary"
              disabled={
                !varObjective.trim() || !varName.trim() || !varMetric.trim()
              }
              isLoading={saveVariableMutation.isPending}
              onClick={() => saveVariableMutation.mutate()}
            >
              Simpan Variabel
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Tujuan Penelitian yang Dijawab"
            required
            value={varObjective}
            onChange={(e) => setVarObjective(e.target.value)}
            placeholder="Contoh: Mengukur penghematan RAM antar skema kuantisasi"
          />
          <Input
            label="Nama Variabel"
            required
            value={varName}
            onChange={(e) => setVarName(e.target.value)}
            placeholder="Contoh: Latensi Token Pertama (TTFT)"
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              label="Peran Variabel"
              value={varRole}
              onChange={(e) =>
                setVarRole(
                  e.target.value as SerializedResearchVariable["role"]
                )
              }
              options={[
                { value: "INDEPENDEN", label: "Variabel Independen" },
                { value: "DEPENDEN", label: "Variabel Dependen" },
                { value: "KONTROL", label: "Variabel Kontrol" },
                { value: "MODERASI", label: "Variabel Moderasi" },
                { value: "MEDIASI", label: "Variabel Mediasi" },
              ]}
            />
            <SelectField
              label="Metode Evaluasi"
              value={varMethod}
              onChange={(e) =>
                setVarMethod(
                  e.target
                    .value as SerializedResearchVariable["evaluationMethod"]
                )
              }
              options={[
                { value: "BENCHMARK_PERFORMA", label: "Benchmark Performa" },
                { value: "KOMPARASI_ALGORITMA", label: "Komparasi Algoritma" },
                {
                  value: "USABILITY_TESTING_SUS",
                  label: "Usability Testing (SUS)",
                },
                { value: "EKSPERIMEN_KONTROL", label: "Eksperimen Kontrol" },
                { value: "STUDI_KASUS", label: "Studi Kasus" },
                { value: "SURVEI_KUANTITATIF", label: "Survei Kuantitatif" },
              ]}
            />
          </div>
          <Input
            label="Metrik Keberhasilan Konkret"
            required
            value={varMetric}
            onChange={(e) => setVarMetric(e.target.value)}
            placeholder="Contoh: Latensi p95 < 180 ms dan Macro F1 degradasi <= 1,5%"
          />
          <Input
            label="Alat Ukur / Instrumen Pengujian"
            value={varTool}
            onChange={(e) => setVarTool(e.target.value)}
            placeholder="Contoh: llama-bench 500 iterasi & scikit-learn"
          />
        </div>
      </Modal>

      {/* Modal Tambah/Ubah Pembimbing */}
      <Modal
        open={supModalOpen}
        onClose={() => setSupModalOpen(false)}
        title={
          editingSupId
            ? "Ubah Profil Dosen Pembimbing"
            : "Tambah Dosen Pembimbing"
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setSupModalOpen(false)}>
              Batal
            </Button>
            <Button
              variant="primary"
              disabled={!supName.trim() || !supCommStyle.trim()}
              isLoading={saveSupervisorMutation.isPending}
              onClick={() => saveSupervisorMutation.mutate()}
            >
              Simpan Profil
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Input
                label="Nama Lengkap & Gelar"
                required
                value={supName}
                onChange={(e) => setSupName(e.target.value)}
                placeholder="Dr. Eng. Sari Wijaya, M.Kom."
              />
            </div>
            <Input
              label="Peran"
              required
              value={supRole}
              onChange={(e) => setSupRole(e.target.value)}
              placeholder="Pembimbing 1"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="NIP / NIDN"
              value={supNidn}
              onChange={(e) => setSupNidn(e.target.value)}
              placeholder="19840512..."
              className="font-mono-tabular"
            />
            <SelectField
              label="Gaya Sitasi"
              value={supCitation}
              onChange={(e) =>
                setSupCitation(e.target.value as "IEEE" | "APA_7")
              }
              options={[
                { value: "IEEE", label: "IEEE" },
                { value: "APA_7", label: "APA Edisi 7" },
              ]}
            />
            <Input
              label="Skor Kecocokan (%)"
              type="number"
              min={0}
              max={100}
              value={supFitScore}
              onChange={(e) => setSupFitScore(Number(e.target.value))}
              className="font-mono-tabular"
            />
          </div>

          <Input
            label="Minat Riset (Pisahkan dengan koma)"
            value={supInterests}
            onChange={(e) => setSupInterests(e.target.value)}
            placeholder="Efisiensi Model Bahasa, Sistem Terdistribusi"
          />

          <Textarea
            label="Gaya Komunikasi & Ekspektasi Bimbingan"
            required
            rows={2}
            value={supCommStyle}
            onChange={(e) => setSupCommStyle(e.target.value)}
            placeholder="Meminta ringkasan progres 1 halaman sebelum bimbingan..."
          />

          <Textarea
            label="Preferensi Teknis"
            rows={2}
            value={supTechPref}
            onChange={(e) => setSupTechPref(e.target.value)}
            placeholder="Wajib menyertakan repositori kode yang dapat direproduksi..."
          />

          <Textarea
            label="Poin Checklist Keselarasan (Satu kriteria per baris)"
            rows={3}
            value={supChecklistText}
            onChange={(e) => setSupChecklistText(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
