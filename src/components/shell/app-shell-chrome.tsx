"use client";

import { useIsMutating, useQuery } from "@tanstack/react-query";
import {
  Activity,
  BookMarked,
  BookOpen,
  Clock,
  Command,
  Compass,
  FilePenLine,
  GitPullRequest,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, CommandBar, type CommandItem } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import { api } from "@/lib/rpc";
import type { WorkspaceOverviewDto } from "@/server/queries";

export interface ShellUserInfo {
  id: string;
  name: string;
  email: string;
}

export interface AppShellChromeProps {
  initialOverview: WorkspaceOverviewDto;
  user: ShellUserInfo;
  children: ReactNode;
}

const CHAPTER_STATUS_LABELS: Record<string, string> = {
  DRAF: "Draf",
  MENUNGGU_KOREKSI_DOSEN: "Menunggu Koreksi",
  REVISI: "Revisi",
  DISETUJUI: "Selesai",
};

export function AppShellChrome({
  initialOverview,
  user,
  children,
}: AppShellChromeProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [showSavedNotice, setShowSavedNotice] = useState(false);

  const isMutatingCount = useIsMutating();
  const prevMutatingRef = useRef(0);

  useEffect(() => {
    if (prevMutatingRef.current > 0 && isMutatingCount === 0) {
      setShowSavedNotice(true);
      const timer = window.setTimeout(() => setShowSavedNotice(false), 2200);
      prevMutatingRef.current = 0;
      return () => window.clearTimeout(timer);
    }
    prevMutatingRef.current = isMutatingCount;
  }, [isMutatingCount]);

  const overviewQuery = useQuery({
    queryKey: ["workspace", "overview"],
    queryFn: async () => {
      const res = await api.api.workspace.overview.$get();
      if (!res.ok) {
        throw new Error("Gagal menyegarkan ringkasan ruang kerja.");
      }
      return res.json();
    },
    initialData: initialOverview,
  });

  const overview = overviewQuery.data;

  const navItems = useMemo(
    () => [
      {
        href: "/",
        label: "Ringkasan",
        icon: LayoutDashboard,
        badgeCount: 0,
        hasWaitingDot: false,
      },
      {
        href: "/riset",
        label: "Fondasi Riset",
        icon: Compass,
        badgeCount: 0,
        hasWaitingDot: false,
      },
      {
        href: "/pustaka",
        label: "Pustaka",
        icon: BookMarked,
        badgeCount: 0,
        hasWaitingDot: false,
      },
      {
        href: "/naskah",
        label: "Ruang Naskah",
        icon: FilePenLine,
        badgeCount: 0,
        hasWaitingDot: false,
      },
      {
        href: "/bimbingan",
        label: "Bimbingan",
        icon: GitPullRequest,
        badgeCount: overview.counts.openRevisionTickets,
        hasWaitingDot: overview.waitingQueueActive,
      },
      {
        href: "/ritme",
        label: "Ritme & Bujet",
        icon: Activity,
        badgeCount: 0,
        hasWaitingDot: false,
      },
    ],
    [overview.counts.openRevisionTickets, overview.waitingQueueActive]
  );

  const commandItems = useMemo<CommandItem[]>(() => {
    const baseCommands: CommandItem[] = [
      {
        id: "nav-home",
        label: "Buka Ringkasan Skripsi",
        category: "Halaman",
        keywords: ["dashboard", "beranda", "ringkasan", "progres"],
        icon: <LayoutDashboard className="h-4 w-4" />,
        onSelect: () => router.push("/"),
      },
      {
        id: "nav-riset",
        label: "Buka Fondasi Riset & Variabel",
        category: "Halaman",
        keywords: ["riset", "topik", "rumusan", "variabel", "pembimbing"],
        icon: <Compass className="h-4 w-4" />,
        onSelect: () => router.push("/riset"),
      },
      {
        id: "nav-pustaka",
        label: "Buka Pustaka & Peta Jurnal",
        category: "Halaman",
        keywords: ["pustaka", "jurnal", "doi", "sitasi", "bibtex"],
        icon: <BookMarked className="h-4 w-4" />,
        onSelect: () => router.push("/pustaka"),
      },
      {
        id: "nav-naskah",
        label: "Buka Ruang Naskah",
        category: "Halaman",
        keywords: ["naskah", "editor", "bab", "docx", "diff"],
        icon: <FilePenLine className="h-4 w-4" />,
        onSelect: () => router.push("/naskah"),
      },
      {
        id: "nav-bimbingan",
        label: "Buka Bimbingan & Tiket Revisi",
        category: "Halaman",
        keywords: ["bimbingan", "revisi", "tiket", "target mikro", "agenda"],
        icon: <GitPullRequest className="h-4 w-4" />,
        onSelect: () => router.push("/bimbingan"),
      },
      {
        id: "nav-ritme",
        label: "Buka Ritme & Bujet",
        category: "Halaman",
        keywords: ["ritme", "pomodoro", "bujet", "biaya", "buddy"],
        icon: <Activity className="h-4 w-4" />,
        onSelect: () => router.push("/ritme"),
      },
      {
        id: "act-new-ticket",
        label: "Buat Tiket Revisi Baru",
        category: "Aksi Cepat",
        keywords: ["tambah", "buat", "tiket", "revisi"],
        icon: <Plus className="h-4 w-4" />,
        onSelect: () => router.push("/bimbingan?tab=tiket&aksi=tiket-baru"),
      },
      {
        id: "act-new-microtask",
        label: "Tambah Target Mikro Harian",
        category: "Aksi Cepat",
        keywords: ["tambah", "target", "mikro", "tugas", "jeda tunggu"],
        icon: <Clock className="h-4 w-4" />,
        onSelect: () => router.push("/bimbingan?tab=mikro&aksi=target-baru"),
      },
      {
        id: "act-agenda",
        label: "Susun Agenda Bimbingan",
        category: "Aksi Cepat",
        keywords: ["agenda", "bimbingan", "whatsapp", "kendala"],
        icon: <GitPullRequest className="h-4 w-4" />,
        onSelect: () => router.push("/bimbingan?tab=log&aksi=agenda"),
      },
      {
        id: "act-variable",
        label: "Tambah Variabel Penelitian",
        category: "Aksi Cepat",
        keywords: ["variabel", "independen", "dependen", "metrik"],
        icon: <Compass className="h-4 w-4" />,
        onSelect: () => router.push("/riset?tab=variabel"),
      },
      {
        id: "act-focus-session",
        label: "Mulai Sesi Fokus",
        category: "Aksi Cepat",
        keywords: ["fokus", "pomodoro", "timer", "ritme"],
        icon: <Clock className="h-4 w-4" />,
        onSelect: () => router.push("/ritme?tab=fokus&aksi=mulai-fokus"),
      },
      {
        id: "act-daily-checkin",
        label: "Check-in Progres Hari Ini",
        category: "Aksi Cepat",
        keywords: ["checkin", "buddy", "streak", "teman", "progres"],
        icon: <Activity className="h-4 w-4" />,
        onSelect: () => router.push("/ritme?tab=buddy&aksi=checkin"),
      },
      {
        id: "act-new-expense",
        label: "Catat Pengeluaran Skripsi",
        category: "Aksi Cepat",
        keywords: ["bujet", "biaya", "pengeluaran", "cetak", "rupiah"],
        icon: <Plus className="h-4 w-4" />,
        onSelect: () => router.push("/ritme?tab=bujet&aksi=pengeluaran-baru"),
      },
    ];

    const chapterCommands: CommandItem[] = overview.chapters.map((ch) => ({
      id: `ch-${ch.id}`,
      label: `${ch.title} (${CHAPTER_STATUS_LABELS[ch.status] ?? ch.status})`,
      category: "Bab Skripsi",
      shortcut: `${ch.completionPercent}%`,
      keywords: [ch.code, ch.title, ch.currentVersionLabel, ch.status],
      icon: <BookOpen className="h-4 w-4" />,
      onSelect: () => router.push("/bimbingan?tab=siklus"),
    }));

    const ticketCommands: CommandItem[] = overview.priorityTickets
      .slice(0, 8)
      .map((ticket) => ({
        id: `tk-${ticket.id}`,
        label: ticket.actionableInstruction,
        category: "Tiket Revisi",
        keywords: [ticket.sourceFeedbackLine, ticket.status, "revisi"],
        icon: <GitPullRequest className="h-4 w-4" />,
        onSelect: () => router.push("/bimbingan?tab=tiket"),
      }));

    return [...baseCommands, ...chapterCommands, ...ticketCommands];
  }, [overview.chapters, overview.priorityTickets, router]);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    await authClient.signOut();
    router.replace("/masuk");
    router.refresh();
  };

  return (
    <div className="min-h-dvh flex bg-canvas text-ink">
      {/* Desktop Sidebar */}
      <aside
        data-shell-chrome="true"
        aria-label="Navigasi utama ruang kerja"
        className={cn(
          "hidden lg:flex lg:flex-col lg:shrink-0 border-r-2 border-ink bg-surface sticky top-0 h-dvh",
          sidebarCollapsed ? "w-20" : "w-64"
        )}
      >
        <div
          className={cn(
            "flex border-b-2 border-ink",
            sidebarCollapsed
              ? "flex-col items-center justify-center gap-2 px-2 py-3"
              : "h-14 items-center justify-between gap-2 px-4"
          )}
        >
          <Link
            href="/"
            aria-label="Beranda SKRIPSI.OS"
            className="flex items-center gap-2.5 min-w-0"
          >
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center border-2 border-ink bg-burgundy text-on-accent">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </span>
            {!sidebarCollapsed ? (
              <span className="font-display text-lg font-bold tracking-tight text-ink truncate">
                SKRIPSI.OS
              </span>
            ) : null}
          </Link>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-label={
              sidebarCollapsed ? "Perluas bilah sisi" : "Ciutkan bilah sisi"
            }
            className="brutal-btn-flat inline-flex h-8 w-8 shrink-0 items-center justify-center bg-canvas text-ink hover:bg-ink hover:text-canvas cursor-pointer"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-6 flex flex-col gap-2">
          {navItems.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                title={sidebarCollapsed ? item.label : undefined}
                className={cn(
                  "flex min-h-11 items-center justify-between gap-2 border-2 px-3.5 py-2.5 text-sm font-semibold transition-colors duration-100 ease-linear",
                  sidebarCollapsed && "justify-center px-2",
                  isActive
                    ? "border-ink bg-burgundy text-on-accent"
                    : "border-transparent text-ink hover:border-ink hover:bg-canvas"
                )}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {!sidebarCollapsed ? (
                    <span className="truncate">{item.label}</span>
                  ) : null}
                </span>

                {!sidebarCollapsed &&
                (item.badgeCount > 0 || item.hasWaitingDot) ? (
                  <span className="inline-flex items-center gap-1.5">
                    {item.hasWaitingDot ? (
                      <span
                        title="Jeda Tunggu Aktif"
                        className={cn(
                          "h-1.5 w-1.5 shrink-0",
                          isActive ? "bg-canvas" : "bg-status-warn"
                        )}
                      />
                    ) : null}
                    {item.badgeCount > 0 ? (
                      <span
                        className={cn(
                          "font-mono-tabular border px-1.5 py-0.5 text-xs font-bold leading-none",
                          isActive
                            ? "border-canvas/60 text-canvas"
                            : "border-ink bg-canvas text-ink"
                        )}
                      >
                        {item.badgeCount}
                      </span>
                    ) : null}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-t-2 border-ink bg-surface px-4 pt-4 pb-6">
          {sidebarCollapsed ? (
            <Button
              variant="outline"
              size="icon"
              isLoading={isSigningOut}
              onClick={handleSignOut}
              aria-label="Keluar dari sesi"
              className="w-full"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-ink">
                  {user.name}
                </p>
                <p className="truncate text-xs text-ink-subtle">{user.email}</p>
              </div>
              <Button
                variant="outline"
                size="icon"
                isLoading={isSigningOut}
                onClick={handleSignOut}
                aria-label="Keluar dari akun"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/50"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <nav
            aria-label="Menu navigasi seluler"
            className="relative z-10 flex w-72 max-w-[85%] flex-col border-r-2 border-ink bg-surface h-dvh"
          >
            <div className="flex h-14 items-center justify-between border-b-2 border-ink px-4">
              <span className="font-display text-lg font-bold text-ink">
                SKRIPSI.OS
              </span>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Tutup menu navigasi"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-5 flex flex-col gap-2">
              {navItems.map((item) => {
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileNavOpen(false)}
                    className={cn(
                      "flex min-h-11 items-center justify-between gap-2 border-2 px-3.5 py-2.5 text-sm font-semibold",
                      isActive
                        ? "border-ink bg-burgundy text-on-accent"
                        : "border-transparent text-ink hover:border-ink hover:bg-canvas"
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    {item.badgeCount > 0 ? (
                      <span className="font-mono-tabular border border-ink bg-canvas px-1.5 py-0.5 text-xs font-bold text-ink">
                        {item.badgeCount}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
            <div className="border-t-2 border-ink bg-surface px-4 pt-4 pb-6 flex items-center justify-between gap-2">
              <span className="truncate text-xs font-bold text-ink">
                {user.name}
              </span>
              <Button
                variant="outline"
                size="sm"
                isLoading={isSigningOut}
                onClick={handleSignOut}
              >
                Keluar
              </Button>
            </div>
          </nav>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          data-shell-chrome="true"
          className="sticky top-0 z-30 border-b-2 border-ink bg-canvas"
        >
          <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Buka menu navigasi"
                className="brutal-btn-flat inline-flex h-9 w-9 shrink-0 items-center justify-center bg-canvas text-ink lg:hidden cursor-pointer"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>

              <p className="truncate text-sm font-bold text-ink max-w-md xl:max-w-2xl">
                {overview.project.validatedTitle}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              {isMutatingCount > 0 ? (
                <span
                  role="status"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-subtle"
                >
                  <span
                    className="h-1.5 w-1.5 bg-status-warn"
                    aria-hidden="true"
                  />
                  <span>Menyimpan…</span>
                </span>
              ) : showSavedNotice ? (
                <span
                  role="status"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-subtle"
                >
                  <span
                    className="h-1.5 w-1.5 bg-status-ok"
                    aria-hidden="true"
                  />
                  <span>Tersimpan</span>
                </span>
              ) : null}

              <Button
                variant="outline"
                size="sm"
                onClick={() => setCommandOpen(true)}
                leftIcon={<Command className="h-3.5 w-3.5" />}
              >
                <span>Cari · Ctrl+K</span>
              </Button>

              <Link
                href="/naskah"
                className="brutal-btn-primary hidden sm:inline-flex min-h-8 items-center gap-1.5 bg-burgundy px-3 py-1.5 text-xs font-semibold text-on-accent hover:bg-ink hover:text-canvas"
              >
                <FilePenLine className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tulis Naskah</span>
              </Link>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-[1280px]">{children}</div>
        </main>
      </div>

      <CommandBar
        open={commandOpen}
        onOpenChange={setCommandOpen}
        items={commandItems}
      />
    </div>
  );
}
