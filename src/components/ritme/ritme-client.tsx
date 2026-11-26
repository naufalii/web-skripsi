"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ClipboardCopy,
  Edit3,
  ExternalLink,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  UserPlus,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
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
} from "@/components/ui";
import { api } from "@/lib/rpc";
import type {
  BudgetCategory,
  RitmeWorkspaceDto,
  SerializedOperationalExpense,
  SerializedRhythmSession,
} from "@/server/queries";

const BUDGET_CATEGORY_LABELS: Record<BudgetCategory, string> = {
  CETAK_JILID_REVISI: "Cetak & Jilid Revisi",
  HOSTING_CLOUD_DOMAIN: "Hosting / Cloud / Domain",
  KUESIONER_RESPONDEN: "Kuesioner & Responden",
  LAINNYA: "Lainnya",
};

const BUDGET_CATEGORIES: readonly BudgetCategory[] = [
  "CETAK_JILID_REVISI",
  "HOSTING_CLOUD_DOMAIN",
  "KUESIONER_RESPONDEN",
  "LAINNYA",
];

function formatRupiah(amount: number): string {
  return `Rp ${amount.toLocaleString("id-ID")}`;
}

function formatSecondsMmSs(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function RitmeClient({
  initialData,
  initialTab = "fokus",
  initialAction,
}: {
  initialData: RitmeWorkspaceDto;
  initialTab?: string;
  initialAction?: string;
}) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState(
    ["fokus", "buddy", "bujet"].includes(initialTab) ? initialTab : "fokus"
  );

  useEffect(() => {
    if (["fokus", "buddy", "bujet"].includes(initialTab)) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const ritmeQuery = useQuery({
    queryKey: ["ritme"],
    queryFn: async () => {
      const res = await api.api.ritme.$get();
      if (!res.ok) throw new Error("Gagal memuat data Modul Ritme.");
      return res.json();
    },
    initialData,
  });

  const data = ritmeQuery.data;

  // =========================================================================
  // 1. TIMER FOKUS
  // =========================================================================
  const [focusPreset, setFocusPreset] = useState<"25_5" | "45_10" | "KUSTOM">(
    "25_5"
  );
  const [focusMinutesCfg, setFocusMinutesCfg] = useState(25);
  const [breakMinutesCfg, setBreakMinutesCfg] = useState(5);
  const [timerMode, setTimerMode] = useState<"FOKUS" | "ISTIRAHAT">("FOKUS");
  const [isRunning, setIsRunning] = useState(initialAction === "mulai-fokus");
  const [remainingSeconds, setRemainingSeconds] = useState(25 * 60);
  const [sessionFinishedBanner, setSessionFinishedBanner] = useState(false);

  const targetEndTimestampRef = useRef<number | null>(
    initialAction === "mulai-fokus" ? Date.now() + 25 * 60 * 1000 : null
  );

  const [sessionChapterId, setSessionChapterId] = useState(
    data.chapters[1]?.id ?? data.chapters[0]?.id ?? ""
  );
  const [sessionWords, setSessionWords] = useState(250);
  const [sessionMood, setSessionMood] = useState(
    "Fokus stabil menyelesaikan target subbab"
  );

  useEffect(() => {
    if (!isRunning) return;

    if (targetEndTimestampRef.current === null) {
      targetEndTimestampRef.current = Date.now() + remainingSeconds * 1000;
    }

    const intervalId = window.setInterval(() => {
      const endAt = targetEndTimestampRef.current;
      if (!endAt) return;
      const diffSec = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setRemainingSeconds(diffSec);

      if (diffSec <= 0) {
        setIsRunning(false);
        targetEndTimestampRef.current = null;
        if (timerMode === "FOKUS") {
          setSessionFinishedBanner(true);
        }
      }
    }, 250);

    return () => window.clearInterval(intervalId);
  }, [isRunning, remainingSeconds, timerMode]);

  const applyPreset = (
    preset: "25_5" | "45_10" | "KUSTOM",
    fMins: number,
    bMins: number
  ) => {
    setIsRunning(false);
    targetEndTimestampRef.current = null;
    setSessionFinishedBanner(false);
    setFocusPreset(preset);
    setFocusMinutesCfg(fMins);
    setBreakMinutesCfg(bMins);
    setTimerMode("FOKUS");
    setRemainingSeconds(fMins * 60);
  };

  const togglePlayPause = () => {
    if (isRunning) {
      const endAt = targetEndTimestampRef.current;
      if (endAt) {
        setRemainingSeconds(Math.max(0, Math.ceil((endAt - Date.now()) / 1000)));
      }
      targetEndTimestampRef.current = null;
      setIsRunning(false);
    } else {
      setSessionFinishedBanner(false);
      targetEndTimestampRef.current = Date.now() + remainingSeconds * 1000;
      setIsRunning(true);
    }
  };

  const resetTimer = () => {
    setIsRunning(false);
    targetEndTimestampRef.current = null;
    setSessionFinishedBanner(false);
    const mins = timerMode === "FOKUS" ? focusMinutesCfg : breakMinutesCfg;
    setRemainingSeconds(mins * 60);
  };

  const startBreakMode = () => {
    setIsRunning(true);
    setSessionFinishedBanner(false);
    setTimerMode("ISTIRAHAT");
    const secs = breakMinutesCfg * 60;
    setRemainingSeconds(secs);
    targetEndTimestampRef.current = Date.now() + secs * 1000;
  };

  const logSessionMutation = useMutation({
    mutationFn: async (payload: {
      focusMinutes: number;
      wordsWritten: number;
      moodCheckIn: string;
    }) => {
      const res = await api.api.ritme.sessions.$post({
        json: {
          chapterId: sessionChapterId || null,
          focusMinutes: payload.focusMinutes,
          wordsWritten: payload.wordsWritten,
          pomodoroCycles: 1,
          moodCheckIn: payload.moodCheckIn,
        },
      });
      if (!res.ok) throw new Error("Gagal mencatat sesi fokus.");
      return res.json();
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ["ritme"] });
      const prev = queryClient.getQueryData<RitmeWorkspaceDto>(["ritme"]);
      if (prev) {
        const optimisticSession: SerializedRhythmSession = {
          id: `temp-ses-${Date.now()}`,
          chapterId: sessionChapterId || null,
          focusMinutes: payload.focusMinutes,
          wordsWritten: payload.wordsWritten,
          dailyGoalTarget: prev.dailyWordGoal,
          goalUnlocked: payload.wordsWritten >= prev.dailyWordGoal,
          pomodoroCycles: 1,
          moodCheckIn: payload.moodCheckIn,
          createdAt: new Date().toISOString(),
        };
        const updatedHeatmap = prev.heatmap28Days.map((cell, idx, arr) =>
          idx === arr.length - 1
            ? {
                ...cell,
                totalMinutes: cell.totalMinutes + payload.focusMinutes,
                totalWords: cell.totalWords + payload.wordsWritten,
                sessionsCount: cell.sessionsCount + 1,
              }
            : cell
        );

        queryClient.setQueryData<RitmeWorkspaceDto>(["ritme"], {
          ...prev,
          sessions: [optimisticSession, ...prev.sessions],
          streakStats: {
            ...prev.streakStats,
            checkedInToday: true,
            weeklyStreakDays: prev.streakStats.checkedInToday
              ? prev.streakStats.weeklyStreakDays
              : Math.min(7, prev.streakStats.weeklyStreakDays + 1),
            todayFocusMinutes:
              prev.streakStats.todayFocusMinutes + payload.focusMinutes,
            todayWordsWritten:
              prev.streakStats.todayWordsWritten + payload.wordsWritten,
          },
          heatmap28Days: updatedHeatmap,
        });
      }
      setSessionFinishedBanner(false);
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["ritme"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["ritme"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  const deleteSessionMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.ritme.sessions[":id"].$delete({
        param: { id },
      });
      if (!res.ok) throw new Error("Gagal menghapus sesi.");
      return res.json();
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["ritme"] });
      const prev = queryClient.getQueryData<RitmeWorkspaceDto>(["ritme"]);
      if (prev) {
        queryClient.setQueryData<RitmeWorkspaceDto>(["ritme"], {
          ...prev,
          sessions: prev.sessions.filter((s) => s.id !== id),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["ritme"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["ritme"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  // =========================================================================
  // 2. BUDDY CHECK-IN
  // =========================================================================
  const [checkInNote, setCheckInNote] = useState(
    data.ownShareProfile?.lastStatusMessage ??
      "Menjaga ritme penulisan dan eksperimen hari ini"
  );
  const [peerCodeInput, setPeerCodeInput] = useState("");
  const [buddyError, setBuddyError] = useState<string | null>(null);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  const manageInviteMutation = useMutation({
    mutationFn: async (payload: {
      rotateCode?: boolean;
      isActive?: boolean;
      statusMessage?: string | null;
      checkInNow?: boolean;
    }) => {
      const res = await api.api.ritme.buddies.invite.$post({ json: payload });
      if (!res.ok) throw new Error("Gagal memperbarui profil berbagi.");
      return res.json();
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ["ritme"] });
      const prev = queryClient.getQueryData<RitmeWorkspaceDto>(["ritme"]);
      if (prev) {
        queryClient.setQueryData<RitmeWorkspaceDto>(["ritme"], {
          ...prev,
          streakStats: payload.checkInNow
            ? {
                ...prev.streakStats,
                checkedInToday: true,
                weeklyStreakDays: prev.streakStats.checkedInToday
                  ? prev.streakStats.weeklyStreakDays
                  : Math.min(7, prev.streakStats.weeklyStreakDays + 1),
              }
            : prev.streakStats,
          ownShareProfile: prev.ownShareProfile
            ? {
                ...prev.ownShareProfile,
                ...(payload.isActive !== undefined
                  ? { isActive: payload.isActive }
                  : {}),
                ...(payload.statusMessage !== undefined
                  ? { lastStatusMessage: payload.statusMessage }
                  : {}),
                ...(payload.checkInNow
                  ? { lastCheckInAt: new Date().toISOString() }
                  : {}),
              }
            : prev.ownShareProfile,
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["ritme"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["ritme"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  const connectBuddyMutation = useMutation({
    mutationFn: async (code: string) => {
      const res = await api.api.ritme.buddies.connect.$post({
        json: { inviteCode: code },
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          "error" in json ? json.error : "Gagal menghubungkan kode rekan."
        );
      }
      return json;
    },
    onSuccess: () => {
      setBuddyError(null);
      setPeerCodeInput("");
      void queryClient.invalidateQueries({ queryKey: ["ritme"] });
    },
    onError: (err) => {
      setBuddyError(
        err instanceof Error ? err.message : "Gagal menambahkan rekan."
      );
    },
  });

  const removeBuddyMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.ritme.buddies[":id"].$delete({
        param: { id },
      });
      if (!res.ok) throw new Error("Gagal melepas rekan.");
      return res.json();
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["ritme"] });
      const prev = queryClient.getQueryData<RitmeWorkspaceDto>(["ritme"]);
      if (prev) {
        queryClient.setQueryData<RitmeWorkspaceDto>(["ritme"], {
          ...prev,
          connectedBuddies: prev.connectedBuddies.filter(
            (b) => b.connectionId !== id
          ),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["ritme"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["ritme"] });
    },
  });

  const handleCopyShareUrl = async () => {
    if (!data.ownShareProfile) return;
    const url = `${window.location.origin}/teman/${data.ownShareProfile.inviteCode}`;
    await navigator.clipboard.writeText(url);
    setCopiedShareLink(true);
    window.setTimeout(() => setCopiedShareLink(false), 2500);
  };

  // =========================================================================
  // 3. BUJET OPERASIONAL SKRIPSI
  // =========================================================================
  const [expenseModalOpen, setExpenseModalOpen] = useState(
    initialAction === "pengeluaran-baru"
  );

  useEffect(() => {
    if (initialAction === "pengeluaran-baru") {
      setExpenseModalOpen(true);
    } else if (initialAction === "mulai-fokus") {
      setTimerMode("FOKUS");
      targetEndTimestampRef.current = Date.now() + focusMinutesCfg * 60 * 1000;
      setRemainingSeconds(focusMinutesCfg * 60);
      setIsRunning(true);
    }
  }, [focusMinutesCfg, initialAction]);

  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [expCategory, setExpCategory] =
    useState<BudgetCategory>("CETAK_JILID_REVISI");
  const [expDescription, setExpDescription] = useState("");
  const [expAmount, setExpAmount] = useState(35000);
  const [expVendor, setExpVendor] = useState("");
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));
  const [filterCategory, setFilterCategory] = useState<string>("SEMUA");
  const [budgetCapInput, setBudgetCapInput] = useState(data.totalBudgetCapIdr);

  const openNewExpenseModal = () => {
    setEditingExpenseId(null);
    setExpCategory("CETAK_JILID_REVISI");
    setExpDescription("");
    setExpAmount(35000);
    setExpVendor("");
    setExpDate(new Date().toISOString().slice(0, 10));
    setExpenseModalOpen(true);
  };

  const openEditExpenseModal = (exp: SerializedOperationalExpense) => {
    setEditingExpenseId(exp.id);
    setExpCategory(exp.category);
    setExpDescription(exp.itemDescription);
    setExpAmount(exp.amountIdr);
    setExpVendor(exp.vendorOrNotes ?? "");
    setExpDate(exp.spentAt.slice(0, 10));
    setExpenseModalOpen(true);
  };

  const updateBudgetCapMutation = useMutation({
    mutationFn: async (cap: number) => {
      const res = await api.api.ritme["budget-cap"].$patch({
        json: { totalBudgetCapIdr: cap },
      });
      if (!res.ok) throw new Error("Gagal memperbarui pagu anggaran.");
      return res.json();
    },
    onMutate: async (cap) => {
      await queryClient.cancelQueries({ queryKey: ["ritme"] });
      const prev = queryClient.getQueryData<RitmeWorkspaceDto>(["ritme"]);
      if (prev) {
        queryClient.setQueryData<RitmeWorkspaceDto>(["ritme"], {
          ...prev,
          totalBudgetCapIdr: cap,
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["ritme"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["ritme"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  const saveExpenseMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        category: expCategory,
        itemDescription: expDescription.trim(),
        amountIdr: Number(expAmount) || 0,
        vendorOrNotes: expVendor.trim() || null,
        spentAt: new Date(expDate).toISOString(),
      };

      if (editingExpenseId) {
        const res = await api.api.ritme.expenses[":id"].$patch({
          param: { id: editingExpenseId },
          json: payload,
        });
        if (!res.ok) throw new Error("Gagal memperbarui pengeluaran.");
        return res.json();
      }

      const res = await api.api.ritme.expenses.$post({ json: payload });
      if (!res.ok) throw new Error("Gagal mencatat pengeluaran.");
      return res.json();
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["ritme"] });
      const prev = queryClient.getQueryData<RitmeWorkspaceDto>(["ritme"]);
      const amountNum = Number(expAmount) || 0;

      if (prev) {
        if (editingExpenseId) {
          const nextExpenses = prev.expenses.map((item) =>
            item.id === editingExpenseId
              ? {
                  ...item,
                  category: expCategory,
                  itemDescription: expDescription.trim(),
                  amountIdr: amountNum,
                  vendorOrNotes: expVendor.trim() || null,
                  spentAt: new Date(expDate).toISOString(),
                }
              : item
          );
          const nextSpent = nextExpenses.reduce(
            (sum, x) => sum + x.amountIdr,
            0
          );
          queryClient.setQueryData<RitmeWorkspaceDto>(["ritme"], {
            ...prev,
            expenses: nextExpenses,
            totalSpentIdr: nextSpent,
          });
        } else {
          const tempItem: SerializedOperationalExpense = {
            id: `temp-exp-${Date.now()}`,
            projectId: prev.projectId,
            category: expCategory,
            itemDescription: expDescription.trim(),
            amountIdr: amountNum,
            vendorOrNotes: expVendor.trim() || null,
            spentAt: new Date(expDate).toISOString(),
            createdAt: new Date().toISOString(),
          };
          const nextExpenses = [tempItem, ...prev.expenses];
          queryClient.setQueryData<RitmeWorkspaceDto>(["ritme"], {
            ...prev,
            expenses: nextExpenses,
            totalSpentIdr: prev.totalSpentIdr + amountNum,
          });
        }
      }

      setExpenseModalOpen(false);
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["ritme"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["ritme"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  const deleteExpenseMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.ritme.expenses[":id"].$delete({
        param: { id },
      });
      if (!res.ok) throw new Error("Gagal menghapus pengeluaran.");
      return res.json();
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["ritme"] });
      const prev = queryClient.getQueryData<RitmeWorkspaceDto>(["ritme"]);
      if (prev) {
        const nextExpenses = prev.expenses.filter((x) => x.id !== id);
        const nextSpent = nextExpenses.reduce((sum, x) => sum + x.amountIdr, 0);
        queryClient.setQueryData<RitmeWorkspaceDto>(["ritme"], {
          ...prev,
          expenses: nextExpenses,
          totalSpentIdr: nextSpent,
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["ritme"], ctx.prev);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["ritme"] });
      void queryClient.invalidateQueries({ queryKey: ["workspace", "overview"] });
    },
  });

  const remainingBudgetIdr = data.totalBudgetCapIdr - data.totalSpentIdr;
  const budgetRatioPercent =
    data.totalBudgetCapIdr > 0
      ? Math.round((data.totalSpentIdr / data.totalBudgetCapIdr) * 100)
      : 0;

  const categoryTotals = useMemo(() => {
    const map = new Map<BudgetCategory, number>();
    for (const cat of BUDGET_CATEGORIES) {
      map.set(cat, 0);
    }
    for (const exp of data.expenses) {
      map.set(exp.category, (map.get(exp.category) ?? 0) + exp.amountIdr);
    }
    return map;
  }, [data.expenses]);

  const filteredExpenses = useMemo(() => {
    if (filterCategory === "SEMUA") return data.expenses;
    return data.expenses.filter((e) => e.category === filterCategory);
  }, [data.expenses, filterCategory]);

  const chapterMap = useMemo(
    () => new Map(data.chapters.map((c) => [c.id, c])),
    [data.chapters]
  );

  return (
    <div className="space-y-8">
      {/* Judul Halaman dengan Indikator Streak & Check-in Sejajar Rapi (Inline) */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl font-bold text-ink">
            Ritme & Bujet
          </h1>
          <Badge variant="kritis" mono>
            Streak {data.streakStats.weeklyStreakDays}/7 Hari
          </Badge>
          <Badge
            variant={data.streakStats.checkedInToday ? "selesai" : "menunggu"}
          >
            {data.streakStats.checkedInToday
              ? "Sudah Check-in"
              : "Belum Check-in"}
          </Badge>
        </div>
        <p className="text-sm text-ink-subtle">
          Timer fokus, lingkar akuntabilitas, dan realisasi biaya skripsi.
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList ariaLabel="Sub-modul Ritme, Akuntabilitas, dan Bujet">
          <TabsTrigger value="fokus">Timer & Konsistensi</TabsTrigger>
          <TabsTrigger value="buddy">
            Buddy Check-in ({data.connectedBuddies.length}/2)
          </TabsTrigger>
          <TabsTrigger value="bujet">
            Bujet Operasional ({budgetRatioPercent}%)
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: TIMER FOKUS MONUMENTAL & PETA KONSISTENSI 28 HARI */}
        <TabsContent value="fokus">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <Card surface="canvas" className="lg:col-span-7">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <CardTitle>Timer Fokus</CardTitle>
                    <Badge
                      variant={timerMode === "FOKUS" ? "kritis" : "selesai"}
                    >
                      {timerMode === "FOKUS" ? "Fokus" : "Istirahat"}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant={focusPreset === "25_5" ? "primary" : "outline"}
                      onClick={() => applyPreset("25_5", 25, 5)}
                    >
                      25/5
                    </Button>
                    <Button
                      size="sm"
                      variant={focusPreset === "45_10" ? "primary" : "outline"}
                      onClick={() => applyPreset("45_10", 45, 10)}
                    >
                      45/10
                    </Button>
                    <Button
                      size="sm"
                      variant={focusPreset === "KUSTOM" ? "primary" : "outline"}
                      onClick={() =>
                        applyPreset("KUSTOM", focusMinutesCfg, breakMinutesCfg)
                      }
                    >
                      Kustom
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="flex flex-col gap-8">
                {sessionFinishedBanner ? (
                  <div
                    role="status"
                    className="brutal-panel bg-surface p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <p className="text-sm font-bold text-ink">
                      Sesi fokus {focusMinutesCfg} menit selesai. Ambil jeda
                      istirahat sejenak.
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          logSessionMutation.mutate({
                            focusMinutes: focusMinutesCfg,
                            wordsWritten: Number(sessionWords) || 0,
                            moodCheckIn: sessionMood,
                          })
                        }
                      >
                        Simpan Sesi
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={startBreakMode}
                      >
                        Istirahat ({breakMinutesCfg} mnt)
                      </Button>
                    </div>
                  </div>
                ) : null}

                {focusPreset === "KUSTOM" ? (
                  <div className="grid grid-cols-2 gap-4 border-b-2 border-ink pb-5">
                    <Input
                      label="Menit Fokus"
                      type="number"
                      min={5}
                      max={120}
                      value={focusMinutesCfg}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 25;
                        setFocusMinutesCfg(val);
                        if (!isRunning && timerMode === "FOKUS") {
                          setRemainingSeconds(val * 60);
                        }
                      }}
                      className="font-mono-tabular"
                    />
                    <Input
                      label="Menit Istirahat"
                      type="number"
                      min={2}
                      max={45}
                      value={breakMinutesCfg}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 5;
                        setBreakMinutesCfg(val);
                        if (!isRunning && timerMode === "ISTIRAHAT") {
                          setRemainingSeconds(val * 60);
                        }
                      }}
                      className="font-mono-tabular"
                    />
                  </div>
                ) : null}

                {/* Kanvas Angka Timer Monumental Bebas Distraksi */}
                <div className="py-10 px-4 text-center space-y-6">
                  <p className="font-mono-tabular text-6xl font-bold tracking-tight text-ink sm:text-7xl">
                    {formatSecondsMmSs(remainingSeconds)}
                  </p>

                  <p className="font-mono-tabular text-xs font-medium text-ink-subtle">
                    Hari ini: {data.streakStats.todayFocusMinutes} menit fokus ·{" "}
                    {data.streakStats.todayWordsWritten} kata
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <Button
                      variant="primary"
                      size="lg"
                      onClick={togglePlayPause}
                      leftIcon={
                        isRunning ? (
                          <Pause className="h-4 w-4" />
                        ) : (
                          <Play className="h-4 w-4" />
                        )
                      }
                    >
                      {isRunning ? "Jeda" : "Mulai Fokus"}
                    </Button>
                    <Button
                      variant="outline"
                      size="lg"
                      onClick={resetTimer}
                      leftIcon={<RotateCcw className="h-4 w-4" />}
                    >
                      Atur Ulang
                    </Button>
                  </div>
                </div>

                {/* Catat Sesi Manual tanpa kotak di dalam kotak */}
                <div className="space-y-4 border-t-2 border-ink pt-6">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-ink">
                      Catat Sesi Manual
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <SelectField
                      label="Bab yang Dikerjakan"
                      value={sessionChapterId}
                      onChange={(e) => setSessionChapterId(e.target.value)}
                      options={[
                        { value: "", label: "Umum / Eksperimen" },
                        ...data.chapters.map((c) => ({
                          value: c.id,
                          label: c.title,
                        })),
                      ]}
                    />
                    <Input
                      label="Tambahan Kata"
                      type="number"
                      min={0}
                      max={10000}
                      value={sessionWords}
                      onChange={(e) => setSessionWords(Number(e.target.value))}
                      className="font-mono-tabular"
                    />
                  </div>
                  <Input
                    label="Catatan Sesi"
                    value={sessionMood}
                    onChange={(e) => setSessionMood(e.target.value)}
                    placeholder="Contoh: Menyelesaikan draf Subbab 3.3"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    isLoading={logSessionMutation.isPending}
                    onClick={() =>
                      logSessionMutation.mutate({
                        focusMinutes: focusMinutesCfg,
                        wordsWritten: Number(sessionWords) || 0,
                        moodCheckIn: sessionMood,
                      })
                    }
                    leftIcon={<CheckCircle2 className="h-4 w-4" />}
                  >
                    Simpan Sesi ({focusMinutesCfg} mnt)
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Kolom Kanan: Peta Konsistensi 28 Hari Kompak + Log Sesi */}
            <div className="lg:col-span-5 space-y-8">
              <Card surface="canvas">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>Konsistensi 28 Hari</CardTitle>
                    <span className="font-mono-tabular text-xs font-bold text-ink-subtle">
                      {data.streakStats.weeklyStreakDays}/7 pekan ini
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {/* Grid Sel Kompak 4 Tingkat Warna (#F8F5F0 -> #EDE6DD -> #9A8F89 -> #6E1F2F) */}
                  <div
                    role="grid"
                    aria-label="Matriks konsistensi fokus 28 hari"
                    className="grid grid-cols-7 gap-2"
                  >
                    {data.heatmap28Days.map((cell) => {
                      const dayNum = Number(cell.dateKey.slice(8, 10));
                      const intensityClass =
                        cell.totalMinutes >= 45
                          ? "bg-burgundy text-on-accent"
                          : cell.totalMinutes >= 25
                            ? "bg-muted text-ink"
                            : cell.totalMinutes > 0
                              ? "bg-surface text-ink"
                              : "bg-canvas text-ink-subtle";

                      return (
                        <div
                          key={cell.dateKey}
                          role="gridcell"
                          title={`${cell.dayLabel} (${cell.dateKey}) · ${cell.totalMinutes} menit fokus · ${cell.totalWords} kata`}
                          className={`aspect-square border-2 border-ink flex items-center justify-center ${intensityClass}`}
                        >
                          <span className="font-mono-tabular text-[11px] font-semibold">
                            {dayNum}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 text-xs text-ink-subtle">
                    <span>Arahkan kursor untuk rincian menit</span>
                    <div className="flex items-center gap-1.5">
                      <span>0m</span>
                      <span className="inline-block h-3 w-3 border border-ink bg-canvas" />
                      <span className="inline-block h-3 w-3 border border-ink bg-surface" />
                      <span className="inline-block h-3 w-3 border border-ink bg-muted" />
                      <span className="inline-block h-3 w-3 border border-ink bg-burgundy" />
                      <span>45m+</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card surface="canvas">
                <CardHeader>
                  <CardTitle>Riwayat Sesi Fokus</CardTitle>
                </CardHeader>
                <CardContent className="p-0 sm:p-0">
                  {data.sessions.length === 0 ? (
                    <p className="px-6 py-8 text-xs text-ink-subtle">
                      Belum ada sesi fokus tercatat.
                    </p>
                  ) : (
                    <div className="divide-y-2 divide-ink">
                      {data.sessions.slice(0, 5).map((ses) => {
                        const ch = ses.chapterId
                          ? chapterMap.get(ses.chapterId)
                          : null;
                        return (
                          <div
                            key={ses.id}
                            className="flex items-start justify-between gap-3 px-6 py-3.5 text-xs"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant="kritis" mono>
                                  {ses.focusMinutes} mnt
                                </Badge>
                                <Badge variant="netral" mono>
                                  +{ses.wordsWritten} kata
                                </Badge>
                                {ch ? (
                                  <Badge variant="draf">{ch.title}</Badge>
                                ) : null}
                              </div>
                              {ses.moodCheckIn ? (
                                <p className="font-medium text-ink">
                                  {ses.moodCheckIn}
                                </p>
                              ) : null}
                            </div>
                            <button
                              type="button"
                              onClick={() => deleteSessionMutation.mutate(ses.id)}
                              aria-label="Hapus log sesi"
                              className="p-1 text-ink-subtle hover:text-burgundy cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* TAB 2: LINGKAR AKUNTABILITAS (BUDDY CHECK-IN) */}
        <TabsContent value="buddy">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <Card surface="canvas" className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Check-in & Tautan Publik</CardTitle>
              </CardHeader>

              <CardContent className="flex flex-col gap-5">
                <Input
                  label="Status Progres Hari Ini"
                  value={checkInNote}
                  onChange={(e) => setCheckInNote(e.target.value)}
                  placeholder="Contoh: Menyelesaikan eksperimen kuantisasi Bab IV"
                />

                <Button
                  variant="primary"
                  isLoading={manageInviteMutation.isPending}
                  onClick={() =>
                    manageInviteMutation.mutate({
                      checkInNow: true,
                      statusMessage: checkInNote,
                    })
                  }
                  leftIcon={<CheckCircle2 className="h-4 w-4" />}
                >
                  Check-in Hari Ini
                </Button>

                {data.ownShareProfile ? (
                  <div className="space-y-3 border-t-2 border-ink pt-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-ink">
                        Kode Undangan Anda
                      </span>
                      <Badge
                        variant={
                          data.ownShareProfile.isActive ? "selesai" : "draf"
                        }
                      >
                        {data.ownShareProfile.isActive
                          ? "Berbagi Aktif"
                          : "Nonaktif"}
                      </Badge>
                    </div>

                    <p className="font-mono-tabular text-2xl font-bold text-ink">
                      {data.ownShareProfile.inviteCode}
                    </p>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleCopyShareUrl}
                        leftIcon={<ClipboardCopy className="h-3.5 w-3.5" />}
                      >
                        {copiedShareLink ? "Tautan Tersalin" : "Salin Tautan"}
                      </Button>

                      <Link
                        href={`/teman/${data.ownShareProfile.inviteCode}`}
                        target="_blank"
                        className="brutal-btn-flat inline-flex min-h-8 items-center gap-1.5 bg-canvas px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface"
                      >
                        <span>Kartu Publik</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          manageInviteMutation.mutate({ rotateCode: true })
                        }
                        leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                      >
                        Rotasi Kode
                      </Button>

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          manageInviteMutation.mutate({
                            isActive: !data.ownShareProfile?.isActive,
                          })
                        }
                      >
                        {data.ownShareProfile.isActive
                          ? "Nonaktifkan"
                          : "Aktifkan"}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="border-t-2 border-ink pt-4 text-xs text-ink-subtle">
                    Klik Check-in Hari Ini untuk menerbitkan kode tautan berbagi
                    aman (hanya menampilkan persen bab & streak).
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Panel Rekan Seperjuangan */}
            <div className="lg:col-span-7 space-y-6">
              <div className="brutal-panel bg-surface p-5 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <Input
                    label="Kode Undangan Rekan (Maksimal 2 Rekan Aktif)"
                    value={peerCodeInput}
                    onChange={(e) => setPeerCodeInput(e.target.value)}
                    placeholder="SKR-XXXXXX"
                    className="font-mono-tabular"
                    errorMessage={buddyError ?? undefined}
                  />
                </div>
                <Button
                  variant="primary"
                  disabled={
                    !peerCodeInput.trim() ||
                    data.connectedBuddies.length >= 2
                  }
                  isLoading={connectBuddyMutation.isPending}
                  onClick={() => connectBuddyMutation.mutate(peerCodeInput)}
                  leftIcon={<UserPlus className="h-4 w-4" />}
                >
                  Hubungkan
                </Button>
              </div>

              {data.connectedBuddies.length === 0 ? (
                <Card surface="canvas" padded>
                  <p className="font-display text-base font-bold text-ink">
                    Belum ada rekan terhubung
                  </p>
                  <p className="mt-1 text-xs text-ink-subtle">
                    Masukkan kode undangan teman bimbingan untuk memantau
                    konsistensi bersama.
                  </p>
                </Card>
              ) : (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {data.connectedBuddies.map((peer) => (
                    <Card key={peer.connectionId} surface="canvas">
                      <CardHeader>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <span className="font-mono-tabular inline-flex h-9 w-9 items-center justify-center border-2 border-ink bg-burgundy text-xs font-bold text-on-accent">
                              {peer.card.initials}
                            </span>
                            <div>
                              <CardTitle className="text-base">
                                {peer.card.displayName}
                              </CardTitle>
                              {peer.card.university ? (
                                <p className="text-xs text-ink-subtle">
                                  {peer.card.university}
                                </p>
                              ) : null}
                            </div>
                          </div>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() =>
                              removeBuddyMutation.mutate(peer.connectionId)
                            }
                            aria-label={`Lepas koneksi ${peer.card.displayName}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardHeader>

                      <CardContent className="space-y-4 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={
                              peer.card.checkedInToday ? "selesai" : "menunggu"
                            }
                          >
                            {peer.card.checkedInToday
                              ? "Aktif Hari Ini"
                              : "Belum Check-in"}
                          </Badge>
                          <Badge variant="netral" mono>
                            Streak {peer.card.weeklyStreakDays}/7 hari
                          </Badge>
                        </div>

                        {peer.card.lastStatusMessage ? (
                          <p className="border-t-2 border-ink pt-2.5 text-ink-subtle">
                            &ldquo;{peer.card.lastStatusMessage}&rdquo;
                          </p>
                        ) : null}

                        <div className="space-y-2 border-t-2 border-ink pt-3">
                          {peer.card.chapters.map((ch) => (
                            <div
                              key={ch.code}
                              className="flex items-center justify-between gap-2"
                            >
                              <span className="w-16 truncate font-semibold text-ink">
                                {ch.code.replace("_", " ")}
                              </span>
                              <div className="h-2 flex-1 border border-ink bg-surface">
                                <div
                                  className={
                                    ch.status === "DISETUJUI"
                                      ? "h-full bg-status-ok"
                                      : "h-full bg-burgundy"
                                  }
                                  style={{ width: `${ch.completionPercent}%` }}
                                />
                              </div>
                              <span className="font-mono-tabular w-9 text-right font-bold text-ink">
                                {ch.completionPercent}%
                              </span>
                            </div>
                          ))}
                        </div>
                      </CardContent>

                      <CardFooter>
                        <span className="font-mono-tabular text-xs font-bold text-ink">
                          Rata-rata {peer.card.overallProgressPercent}%
                        </span>
                        <Link
                          href={`/teman/${peer.peerInviteCode}`}
                          target="_blank"
                          className="text-xs font-bold text-burgundy underline underline-offset-4 hover:text-ink"
                        >
                          Kartu publik
                        </Link>
                      </CardFooter>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        {/* TAB 3: PELACAK BUJET OPERASIONAL SKRIPSI */}
        <TabsContent value="bujet">
          <div className="space-y-8">
            {/* Ringkasan 3 Kolom Arsitektural Terpadu tanpa kartu berjejal */}
            <Card surface="canvas">
              <div className="grid grid-cols-1 divide-y-2 divide-ink md:grid-cols-3 md:divide-x-2 md:divide-y-0">
                <div className="p-6 flex flex-col justify-between gap-3">
                  <span className="text-xs font-bold text-ink-subtle">
                    Pagu Anggaran Skripsi
                  </span>
                  <p className="font-mono-tabular text-2xl font-bold text-ink">
                    {formatRupiah(data.totalBudgetCapIdr)}
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="number"
                      min={0}
                      step={50000}
                      value={budgetCapInput}
                      onChange={(e) => setBudgetCapInput(Number(e.target.value))}
                      aria-label="Ubah pagu anggaran dalam Rupiah"
                      className="brutal-input h-8 w-full px-2.5 font-mono-tabular text-xs"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        updateBudgetCapMutation.mutate(
                          Math.max(0, Number(budgetCapInput) || 0)
                        )
                      }
                    >
                      Simpan
                    </Button>
                  </div>
                </div>

                <div className="p-6 flex flex-col justify-between gap-3">
                  <span className="text-xs font-bold text-ink-subtle">
                    Total Terpakai ({budgetRatioPercent}%)
                  </span>
                  <p className="font-mono-tabular text-2xl font-bold text-ink">
                    {formatRupiah(data.totalSpentIdr)}
                  </p>
                  <div className="h-2.5 w-full border-2 border-ink bg-surface">
                    <div
                      className={
                        budgetRatioPercent > 100
                          ? "h-full bg-burgundy"
                          : budgetRatioPercent >= 80
                            ? "h-full bg-status-warn"
                            : "h-full bg-status-ok"
                      }
                      style={{
                        width: `${Math.min(100, Math.max(0, budgetRatioPercent))}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="p-6 flex flex-col justify-between gap-3">
                  <span className="text-xs font-bold text-ink-subtle">
                    Sisa Dana Operasional
                  </span>
                  <p
                    className={`font-mono-tabular text-2xl font-bold ${
                      remainingBudgetIdr < 0 ? "text-burgundy" : "text-ink"
                    }`}
                  >
                    {formatRupiah(remainingBudgetIdr)}
                  </p>
                  <div>
                    <Badge
                      variant={
                        budgetRatioPercent > 100
                          ? "kritis"
                          : budgetRatioPercent >= 80
                            ? "menunggu"
                            : "selesai"
                      }
                    >
                      {budgetRatioPercent > 100
                        ? "Melebihi Pagu"
                        : budgetRatioPercent >= 80
                          ? "Mendekati Batas"
                          : "Anggaran Aman"}
                    </Badge>
                  </div>
                </div>
              </div>
            </Card>

            {/* Strip 4 Kategori Datar tanpa kotak di dalam kotak */}
            <div className="brutal-panel bg-surface grid grid-cols-1 divide-y-2 divide-ink sm:grid-cols-2 lg:grid-cols-4 lg:divide-x-2 lg:divide-y-0">
              {BUDGET_CATEGORIES.map((cat) => {
                const catSpent = categoryTotals.get(cat) ?? 0;
                const catPct =
                  data.totalBudgetCapIdr > 0
                    ? Math.round((catSpent / data.totalBudgetCapIdr) * 100)
                    : 0;
                return (
                  <div key={cat} className="p-5 flex flex-col gap-1.5">
                    <span className="text-xs font-bold text-ink">
                      {BUDGET_CATEGORY_LABELS[cat]}
                    </span>
                    <span className="font-mono-tabular text-base font-bold text-ink">
                      {formatRupiah(catSpent)}
                    </span>
                    <div className="h-1.5 w-full border border-ink bg-canvas">
                      <div
                        className={
                          catPct > 100
                            ? "h-full bg-burgundy"
                            : catPct >= 80
                              ? "h-full bg-status-warn"
                              : "h-full bg-ink"
                        }
                        style={{
                          width: `${Math.min(100, Math.max(0, catPct))}%`,
                        }}
                      />
                    </div>
                    <span className="font-mono-tabular text-[11px] text-ink-subtle">
                      {catPct}% dari pagu
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Filter & Tabel Buku Besar Pengeluaran */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="w-64">
                  <SelectField
                    label="Kategori Biaya"
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    options={[
                      { value: "SEMUA", label: "Semua Kategori" },
                      ...BUDGET_CATEGORIES.map((c) => ({
                        value: c,
                        label: BUDGET_CATEGORY_LABELS[c],
                      })),
                    ]}
                  />
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  onClick={openNewExpenseModal}
                  leftIcon={<Wallet className="h-4 w-4" />}
                >
                  Catat Pengeluaran
                </Button>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Kategori</TableHead>
                    <TableHead>Rincian Keperluan</TableHead>
                    <TableHead>Nominal (Rp)</TableHead>
                    <TableHead>Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredExpenses.length === 0 ? (
                    <TableEmptyState
                      colSpan={5}
                      title="Belum ada catatan pengeluaran"
                      description="Catat biaya cetak, cloud server, atau responden skripsi Anda."
                      action={
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={openNewExpenseModal}
                          leftIcon={<Plus className="h-3.5 w-3.5" />}
                        >
                          Tambah Pengeluaran
                        </Button>
                      }
                    />
                  ) : (
                    filteredExpenses.map((exp) => (
                      <TableRow key={exp.id}>
                        <TableCell className="font-mono-tabular whitespace-nowrap text-xs">
                          {new Date(exp.spentAt).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </TableCell>
                        <TableCell>
                          <Badge variant="draf">
                            {BUDGET_CATEGORY_LABELS[exp.category]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <p className="font-semibold text-ink">
                            {exp.itemDescription}
                          </p>
                          {exp.vendorOrNotes ? (
                            <p className="text-xs text-ink-subtle">
                              {exp.vendorOrNotes}
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell className="font-mono-tabular font-bold whitespace-nowrap">
                          {formatRupiah(exp.amountIdr)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <Button
                              size="icon"
                              variant="outline"
                              onClick={() => openEditExpenseModal(exp)}
                              aria-label={`Ubah pengeluaran ${exp.itemDescription}`}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => deleteExpenseMutation.mutate(exp.id)}
                              aria-label={`Hapus pengeluaran ${exp.itemDescription}`}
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
          </div>
        </TabsContent>
      </Tabs>

      {/* Modal Tambah / Ubah Pengeluaran Operasional */}
      <Modal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        title={
          editingExpenseId
            ? "Ubah Catatan Pengeluaran"
            : "Catat Pengeluaran Skripsi"
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setExpenseModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              variant="primary"
              disabled={!expDescription.trim() || expAmount <= 0}
              isLoading={saveExpenseMutation.isPending}
              onClick={() => saveExpenseMutation.mutate()}
            >
              Simpan Pengeluaran
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <SelectField
            label="Kategori Pengeluaran"
            value={expCategory}
            onChange={(e) => setExpCategory(e.target.value as BudgetCategory)}
            options={BUDGET_CATEGORIES.map((c) => ({
              value: c,
              label: BUDGET_CATEGORY_LABELS[c],
            }))}
          />
          <Input
            label="Deskripsi Pengeluaran"
            required
            value={expDescription}
            onChange={(e) => setExpDescription(e.target.value)}
            placeholder="Contoh: Cetak 2 rangkap draf Bab I sampai III"
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Nominal (Rp)"
              type="number"
              min={500}
              step={1000}
              required
              value={expAmount}
              onChange={(e) => setExpAmount(Number(e.target.value))}
              className="font-mono-tabular"
            />
            <Input
              label="Tanggal Transaksi"
              type="date"
              value={expDate}
              onChange={(e) => setExpDate(e.target.value)}
              className="font-mono-tabular"
            />
          </div>
          <Input
            label="Toko / Penyedia / Catatan"
            value={expVendor}
            onChange={(e) => setExpVendor(e.target.value)}
            placeholder="Contoh: Percetakan Kampus Depok"
          />
        </div>
      </Modal>
    </div>
  );
}
