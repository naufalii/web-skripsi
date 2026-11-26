import { and, asc, desc, eq, isNull } from "drizzle-orm";
import type { SkripsiDatabase } from "@/db";
import {
  buddyConnections,
  chapterSnapshots,
  chapters,
  microTasks,
  operationalExpenses,
  referenceLinks,
  referencesLibrary,
  researchVariables,
  revisionTickets,
  supervisionLogs,
  supervisors,
  technicalAssets,
  thesisProjects,
  users,
  writingRhythmSessions,
  type CampusTemplateConfig,
  type InitialResearchAsset,
  type PdfAttachmentMeta,
  type SupervisionAgendaItem,
  type SupervisorAlignmentItem,
} from "@/db/schema";
import { ensureUserWorkspace } from "./bootstrap";

export type ChapterStatus =
  | "DRAF"
  | "MENUNGGU_KOREKSI_DOSEN"
  | "REVISI"
  | "DISETUJUI";

export type ChapterCode =
  | "ABSTRAK"
  | "BAB_1"
  | "BAB_2"
  | "BAB_3"
  | "BAB_4"
  | "BAB_5"
  | "DAFTAR_PUSTAKA"
  | "LAMPIRAN";

export type RevisionTicketStatus = "TERBUKA" | "DIKERJAKAN" | "SELESAI";
export type MicroTaskStatus = "ANTREAN" | "DIKERJAKAN" | "SELESAI";
export type MicroTaskCategory =
  | "PENULISAN"
  | "PUSTAKA"
  | "IMPLEMENTASI_KODE"
  | "OLAH_DATA"
  | "REVISI_DOSEN"
  | "ADMINISTRASI";

export type ReferenceReadStatus =
  | "BELUM_DIBACA"
  | "SEDANG_DIBACA"
  | "SELESAI_DISINTESIS";

export type ReferenceRelationType =
  | "METODE_SERUPA"
  | "TOPIK_SERUPA"
  | "KONTRADIKSI"
  | "MEMPERLUAS"
  | "BENCHMARK_DASAR";

export type TechnicalAssetType =
  | "GITHUB_REPO"
  | "SKRIP_EKSPERIMEN"
  | "LOG_BENCHMARK"
  | "DATASET"
  | "DIAGRAM_ARSITEKTUR";

export type BudgetCategory =
  | "CETAK_JILID_REVISI"
  | "HOSTING_CLOUD_DOMAIN"
  | "KUESIONER_RESPONDEN"
  | "LAINNYA";

export interface SerializedProject {
  id: string;
  userId: string;
  validatedTitle: string;
  workingSubtitle: string | null;
  initialAssets: InitialResearchAsset[];
  problemStatements: string[];
  researchObjectives: string[];
  scopeLimitations: string[];
  campusTemplateConfig: CampusTemplateConfig;
  dailyWordGoal: number;
  totalBudgetCapIdr: number;
  targetDefenseDate: string | null;
  updatedAt: string;
}

export interface SerializedChapter {
  id: string;
  projectId: string;
  code: ChapterCode;
  title: string;
  status: ChapterStatus;
  wordCount: number;
  targetWordCount: number;
  completionPercent: number;
  currentVersionLabel: string;
  submittedForReviewAt: string | null;
  sortOrder: number;
  updatedAt: string;
}

export interface SerializedChapterWithContent extends SerializedChapter {
  contentMarkdown: string;
  contentJson: Record<string, unknown> | null;
}

export interface SerializedResearchVariable {
  id: string;
  projectId: string;
  objectiveRef: string;
  variableName: string;
  role: "INDEPENDEN" | "DEPENDEN" | "MODERASI" | "MEDIASI" | "KONTROL";
  evaluationMethod:
    | "BENCHMARK_PERFORMA"
    | "KOMPARASI_ALGORITMA"
    | "USABILITY_TESTING_SUS"
    | "STUDI_KASUS"
    | "EKSPERIMEN_KONTROL"
    | "SURVEI_KUANTITATIF";
  successMetric: string;
  measurementTool: string | null;
  sortOrder: number;
}

export interface SerializedSupervisor {
  id: string;
  projectId: string;
  fullName: string;
  nidnOrNip: string | null;
  roleLabel: string;
  researchInterests: string[];
  communicationStyle: string;
  preferredCitationStyle: "APA_7" | "IEEE";
  technicalPreferences: string | null;
  alignmentChecklist: SupervisorAlignmentItem[];
  fitScore: number;
  isActiveAdvisor: boolean;
}

export interface SerializedSnapshot {
  id: string;
  chapterId: string;
  versionLabel: string;
  summaryNote: string;
  wordCount: number;
  wordDelta: number;
  createdAt: string;
}

export interface SerializedFullSnapshot extends SerializedSnapshot {
  contentMarkdown: string;
  isAutomatic: boolean;
}

export interface SerializedSupervisionLog {
  id: string;
  projectId: string;
  supervisorId: string | null;
  chapterId: string | null;
  snapshotId: string | null;
  meetingDate: string;
  agendaItems: SupervisionAgendaItem[];
  supervisorNotes: string;
  nextActionSummary: string | null;
  createdAt: string;
}

export interface SerializedRevisionTicket {
  id: string;
  supervisionLogId: string;
  chapterId: string;
  snapshotId: string | null;
  sourceFeedbackLine: string;
  actionableInstruction: string;
  status: RevisionTicketStatus;
  priorityOrder: number;
  resolvedAt: string | null;
  createdAt: string;
}

export interface SerializedMicroTask {
  id: string;
  projectId: string;
  chapterId: string | null;
  blockedByChapterId: string | null;
  title: string;
  category: MicroTaskCategory;
  estimatedMinutes: number;
  status: MicroTaskStatus;
  isWaitingTimeQueue: boolean;
  sortOrder: number;
  completedAt: string | null;
  createdAt: string;
}

export interface SerializedReference {
  id: string;
  projectId: string;
  chapterId: string | null;
  doi: string | null;
  citationKey: string;
  title: string;
  authors: string[];
  publicationYear: number;
  venueName: string;
  volume: string | null;
  issue: string | null;
  pages: string | null;
  publisher: string | null;
  url: string | null;
  pdfAttachmentMeta: PdfAttachmentMeta | null;
  methodology: string | null;
  keyFindings: string | null;
  researchGap: string | null;
  readStatus: ReferenceReadStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedReferenceLink {
  id: string;
  projectId: string;
  sourceReferenceId: string;
  targetReferenceId: string;
  relationType: ReferenceRelationType;
  sharedTopicOrMethod: string;
  gapSynthesisNote: string | null;
  createdAt: string;
}

export interface SerializedTechnicalAsset {
  id: string;
  chapterId: string;
  assetType: TechnicalAssetType;
  label: string;
  resourceUrl: string;
  notes: string | null;
  createdAt: string;
}

export interface SerializedRhythmSession {
  id: string;
  chapterId: string | null;
  wordsWritten: number;
  dailyGoalTarget: number;
  goalUnlocked: boolean;
  focusMinutes: number;
  pomodoroCycles: number;
  moodCheckIn: string | null;
  createdAt: string;
}

export interface SerializedOperationalExpense {
  id: string;
  projectId: string;
  category: BudgetCategory;
  itemDescription: string;
  amountIdr: number;
  vendorOrNotes: string | null;
  spentAt: string;
  createdAt: string;
}

export interface PublicBuddyChapterProgress {
  code: ChapterCode;
  title: string;
  status: ChapterStatus;
  completionPercent: number;
}

/**
 * Kontrak data publik dengan batas privasi ketat:
 * TIDAK PERNAH memuat isi bab, catatan bimbingan, tiket revisi, email, atau pengeluaran.
 */
export interface PublicBuddyCardDto {
  inviteCode: string;
  displayName: string;
  initials: string;
  university: string | null;
  shortProjectTopic: string;
  overallProgressPercent: number;
  weeklyStreakDays: number;
  checkedInToday: boolean;
  lastCheckInAt: string | null;
  lastStatusMessage: string | null;
  chapters: PublicBuddyChapterProgress[];
}

export interface ConnectedPeerBuddyDto {
  connectionId: string;
  peerInviteCode: string;
  card: PublicBuddyCardDto;
}

export interface OwnBuddyShareState {
  id: string;
  inviteCode: string;
  isActive: boolean;
  lastCheckInAt: string | null;
  lastStatusMessage: string | null;
}

export interface DayHeatmapCell {
  dateKey: string;
  dayLabel: string;
  totalMinutes: number;
  totalWords: number;
  sessionsCount: number;
}

export interface RitmeWorkspaceDto {
  projectId: string;
  dailyWordGoal: number;
  totalBudgetCapIdr: number;
  totalSpentIdr: number;
  chapters: SerializedChapter[];
  sessions: SerializedRhythmSession[];
  streakStats: {
    weeklyStreakDays: number;
    checkedInToday: boolean;
    todayFocusMinutes: number;
    todayWordsWritten: number;
  };
  heatmap28Days: DayHeatmapCell[];
  ownShareProfile: OwnBuddyShareState | null;
  connectedBuddies: ConnectedPeerBuddyDto[];
  expenses: SerializedOperationalExpense[];
}

export interface WorkspaceOverviewDto {
  project: {
    id: string;
    validatedTitle: string;
    workingSubtitle: string | null;
    dailyWordGoal: number;
    targetDefenseDate: string | null;
  };
  chapters: SerializedChapter[];
  priorityTickets: SerializedRevisionTicket[];
  microTasks: SerializedMicroTask[];
  counts: {
    openRevisionTickets: number;
    waitingQueueTasks: number;
    waitingChaptersCount: number;
    overallProgressPercent: number;
  };
  rhythmAndBudget: {
    weeklyStreakDays: number;
    checkedInToday: boolean;
    todayFocusMinutes: number;
    totalBudgetCapIdr: number;
    totalSpentIdr: number;
    budgetUsedPercent: number;
  };
  waitingQueueActive: boolean;
}

export interface RisetWorkspaceDto {
  project: SerializedProject;
  variables: SerializedResearchVariable[];
  supervisors: SerializedSupervisor[];
}

export interface BimbinganWorkspaceDto {
  projectId: string;
  chapters: SerializedChapter[];
  snapshots: SerializedSnapshot[];
  supervisors: SerializedSupervisor[];
  logs: SerializedSupervisionLog[];
  tickets: SerializedRevisionTicket[];
  microTasks: SerializedMicroTask[];
}

export interface PustakaWorkspaceDto {
  projectId: string;
  daftarPustakaChapterId: string | null;
  chapters: SerializedChapter[];
  references: SerializedReference[];
  links: SerializedReferenceLink[];
}

export interface NaskahWorkspaceDto {
  project: {
    id: string;
    validatedTitle: string;
    dailyWordGoal: number;
    campusTemplateConfig: CampusTemplateConfig;
  };
  studentName: string;
  chapters: SerializedChapterWithContent[];
  snapshots: SerializedFullSnapshot[];
  assets: SerializedTechnicalAsset[];
  references: SerializedReference[];
  openTickets: SerializedRevisionTicket[];
}

const CORE_BAB_CODES = new Set<ChapterCode>([
  "BAB_1",
  "BAB_2",
  "BAB_3",
  "BAB_4",
  "BAB_5",
]);

function toWibDateKey(date: Date): string {
  // Waktu Indonesia Barat (UTC+7) untuk akurasi check-in harian mahasiswa Indonesia
  const shifted = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

function buildInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "MH";
  if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? "MH").toUpperCase();
  return `${parts[0]?.[0] ?? "M"}${parts[parts.length - 1]?.[0] ?? "H"}`.toUpperCase();
}

function summarizeRhythmStats(
  sessionRows: ReadonlyArray<{
    createdAt: Date;
    focusMinutes: number;
    wordsWritten: number;
  }>,
  lastCheckInAt?: Date | null
) {
  const now = new Date();
  const todayKey = toWibDateKey(now);

  const byDate = new Map<
    string,
    { minutes: number; words: number; count: number }
  >();

  for (const s of sessionRows) {
    const key = toWibDateKey(s.createdAt);
    const prev = byDate.get(key) ?? { minutes: 0, words: 0, count: 0 };
    byDate.set(key, {
      minutes: prev.minutes + s.focusMinutes,
      words: prev.words + s.wordsWritten,
      count: prev.count + 1,
    });
  }

  if (lastCheckInAt) {
    const checkKey = toWibDateKey(lastCheckInAt);
    if (!byDate.has(checkKey)) {
      byDate.set(checkKey, { minutes: 0, words: 0, count: 1 });
    }
  }

  const checkedInToday = byDate.has(todayKey);
  const todayBucket = byDate.get(todayKey);

  // Hitung jumlah hari aktif dalam 7 hari terakhir (weekly streak)
  let weeklyStreakDays = 0;
  for (let offset = 0; offset < 7; offset++) {
    const d = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
    if (byDate.has(toWibDateKey(d))) {
      weeklyStreakDays++;
    }
  }

  const heatmap28Days: DayHeatmapCell[] = [];
  for (let offset = 27; offset >= 0; offset--) {
    const d = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
    const dateKey = toWibDateKey(d);
    const bucket = byDate.get(dateKey);
    heatmap28Days.push({
      dateKey,
      dayLabel: dateKey.slice(8, 10),
      totalMinutes: bucket?.minutes ?? 0,
      totalWords: bucket?.words ?? 0,
      sessionsCount: bucket?.count ?? 0,
    });
  }

  return {
    weeklyStreakDays,
    checkedInToday,
    todayFocusMinutes: todayBucket?.minutes ?? 0,
    todayWordsWritten: todayBucket?.words ?? 0,
    heatmap28Days,
  };
}

export async function getWorkspaceOverviewData(
  db: SkripsiDatabase,
  userId: string
): Promise<WorkspaceOverviewDto> {
  const project = await ensureUserWorkspace(db, userId);

  const [chapterRows, ticketRows, taskRows, sessionRows, expenseRows, ownShareRows] =
    await Promise.all([
      db
        .select()
        .from(chapters)
        .where(
          and(eq(chapters.userId, userId), eq(chapters.projectId, project.id))
        )
        .orderBy(asc(chapters.sortOrder)),
      db
        .select()
        .from(revisionTickets)
        .where(eq(revisionTickets.userId, userId))
        .orderBy(
          asc(revisionTickets.priorityOrder),
          desc(revisionTickets.createdAt)
        ),
      db
        .select()
        .from(microTasks)
        .where(
          and(
            eq(microTasks.userId, userId),
            eq(microTasks.projectId, project.id)
          )
        )
        .orderBy(asc(microTasks.sortOrder), desc(microTasks.createdAt)),
      db
        .select({
          createdAt: writingRhythmSessions.createdAt,
          focusMinutes: writingRhythmSessions.focusMinutes,
          wordsWritten: writingRhythmSessions.wordsWritten,
        })
        .from(writingRhythmSessions)
        .where(eq(writingRhythmSessions.userId, userId))
        .orderBy(desc(writingRhythmSessions.createdAt))
        .limit(90),
      db
        .select({ amountIdr: operationalExpenses.amountIdr })
        .from(operationalExpenses)
        .where(
          and(
            eq(operationalExpenses.userId, userId),
            eq(operationalExpenses.projectId, project.id)
          )
        ),
      db
        .select({ lastCheckInAt: buddyConnections.lastCheckInAt })
        .from(buddyConnections)
        .where(
          and(
            eq(buddyConnections.ownerUserId, userId),
            isNull(buddyConnections.buddyUserId)
          )
        )
        .limit(1),
    ]);

  const allSerializedChapters: SerializedChapter[] = chapterRows.map((row) => ({
    id: row.id,
    projectId: row.projectId,
    code: row.code,
    title: row.title,
    status: row.status,
    wordCount: row.wordCount,
    targetWordCount: row.targetWordCount,
    completionPercent: row.completionPercent,
    currentVersionLabel: row.currentVersionLabel,
    submittedForReviewAt: row.submittedForReviewAt
      ? row.submittedForReviewAt.toISOString()
      : null,
    sortOrder: row.sortOrder,
    updatedAt: row.updatedAt.toISOString(),
  }));

  const coreChapters = allSerializedChapters.filter((ch) =>
    CORE_BAB_CODES.has(ch.code)
  );

  const serializedTickets: SerializedRevisionTicket[] = ticketRows.map(
    (row) => ({
      id: row.id,
      supervisionLogId: row.supervisionLogId,
      chapterId: row.chapterId,
      snapshotId: row.snapshotId,
      sourceFeedbackLine: row.sourceFeedbackLine,
      actionableInstruction: row.actionableInstruction,
      status: row.status,
      priorityOrder: row.priorityOrder,
      resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    })
  );

  const serializedTasks: SerializedMicroTask[] = taskRows.map((row) => ({
    id: row.id,
    projectId: row.projectId,
    chapterId: row.chapterId,
    blockedByChapterId: row.blockedByChapterId,
    title: row.title,
    category: row.category,
    estimatedMinutes: row.estimatedMinutes,
    status: row.status,
    isWaitingTimeQueue: row.isWaitingTimeQueue,
    sortOrder: row.sortOrder,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  }));

  const openRevisionTickets = serializedTickets.filter(
    (t) => t.status !== "SELESAI"
  ).length;

  const waitingChaptersCount = coreChapters.filter(
    (ch) => ch.status === "MENUNGGU_KOREKSI_DOSEN"
  ).length;

  const waitingQueueTasks = serializedTasks.filter(
    (t) => t.isWaitingTimeQueue && t.status !== "SELESAI"
  ).length;

  const overallProgressPercent =
    coreChapters.length > 0
      ? Math.round(
          coreChapters.reduce((acc, ch) => acc + ch.completionPercent, 0) /
            coreChapters.length
        )
      : 0;

  const rhythmSummary = summarizeRhythmStats(
    sessionRows,
    ownShareRows[0]?.lastCheckInAt ?? null
  );
  const totalSpentIdr = expenseRows.reduce((sum, r) => sum + r.amountIdr, 0);
  const budgetUsedPercent =
    project.totalBudgetCapIdr > 0
      ? Math.round((totalSpentIdr / project.totalBudgetCapIdr) * 100)
      : 0;

  return {
    project: {
      id: project.id,
      validatedTitle: project.validatedTitle,
      workingSubtitle: project.workingSubtitle,
      dailyWordGoal: project.dailyWordGoal,
      targetDefenseDate: project.targetDefenseDate
        ? project.targetDefenseDate.toISOString()
        : null,
    },
    chapters: coreChapters,
    priorityTickets: serializedTickets.filter((t) => t.status !== "SELESAI"),
    microTasks: serializedTasks,
    counts: {
      openRevisionTickets,
      waitingQueueTasks,
      waitingChaptersCount,
      overallProgressPercent,
    },
    rhythmAndBudget: {
      weeklyStreakDays: rhythmSummary.weeklyStreakDays,
      checkedInToday: rhythmSummary.checkedInToday,
      todayFocusMinutes: rhythmSummary.todayFocusMinutes,
      totalBudgetCapIdr: project.totalBudgetCapIdr,
      totalSpentIdr,
      budgetUsedPercent,
    },
    waitingQueueActive: waitingChaptersCount > 0,
  };
}

export async function getRisetWorkspaceData(
  db: SkripsiDatabase,
  userId: string
): Promise<RisetWorkspaceDto> {
  const project = await ensureUserWorkspace(db, userId);

  const [variableRows, supervisorRows] = await Promise.all([
    db
      .select()
      .from(researchVariables)
      .where(
        and(
          eq(researchVariables.userId, userId),
          eq(researchVariables.projectId, project.id)
        )
      )
      .orderBy(asc(researchVariables.sortOrder), asc(researchVariables.createdAt)),
    db
      .select()
      .from(supervisors)
      .where(
        and(
          eq(supervisors.userId, userId),
          eq(supervisors.projectId, project.id)
        )
      )
      .orderBy(desc(supervisors.isActiveAdvisor), asc(supervisors.createdAt)),
  ]);

  return {
    project: {
      id: project.id,
      userId: project.userId,
      validatedTitle: project.validatedTitle,
      workingSubtitle: project.workingSubtitle,
      initialAssets: project.initialAssets,
      problemStatements: project.problemStatements,
      researchObjectives: project.researchObjectives,
      scopeLimitations: project.scopeLimitations,
      campusTemplateConfig: project.campusTemplateConfig,
      dailyWordGoal: project.dailyWordGoal,
      totalBudgetCapIdr: project.totalBudgetCapIdr,
      targetDefenseDate: project.targetDefenseDate
        ? project.targetDefenseDate.toISOString()
        : null,
      updatedAt: project.updatedAt.toISOString(),
    },
    variables: variableRows.map((row) => ({
      id: row.id,
      projectId: row.projectId,
      objectiveRef: row.objectiveRef,
      variableName: row.variableName,
      role: row.role,
      evaluationMethod: row.evaluationMethod,
      successMetric: row.successMetric,
      measurementTool: row.measurementTool,
      sortOrder: row.sortOrder,
    })),
    supervisors: supervisorRows.map((row) => ({
      id: row.id,
      projectId: row.projectId,
      fullName: row.fullName,
      nidnOrNip: row.nidnOrNip,
      roleLabel: row.roleLabel,
      researchInterests: row.researchInterests,
      communicationStyle: row.communicationStyle,
      preferredCitationStyle: row.preferredCitationStyle,
      technicalPreferences: row.technicalPreferences,
      alignmentChecklist: row.alignmentChecklist,
      fitScore: row.fitScore,
      isActiveAdvisor: row.isActiveAdvisor,
    })),
  };
}

export async function getBimbinganWorkspaceData(
  db: SkripsiDatabase,
  userId: string
): Promise<BimbinganWorkspaceDto> {
  const project = await ensureUserWorkspace(db, userId);

  const [chapterRows, snapshotRows, supervisorRows, logRows, ticketRows, taskRows] =
    await Promise.all([
      db
        .select()
        .from(chapters)
        .where(
          and(eq(chapters.userId, userId), eq(chapters.projectId, project.id))
        )
        .orderBy(asc(chapters.sortOrder)),
      db
        .select()
        .from(chapterSnapshots)
        .where(eq(chapterSnapshots.userId, userId))
        .orderBy(desc(chapterSnapshots.createdAt)),
      db
        .select()
        .from(supervisors)
        .where(
          and(
            eq(supervisors.userId, userId),
            eq(supervisors.projectId, project.id)
          )
        )
        .orderBy(asc(supervisors.createdAt)),
      db
        .select()
        .from(supervisionLogs)
        .where(
          and(
            eq(supervisionLogs.userId, userId),
            eq(supervisionLogs.projectId, project.id)
          )
        )
        .orderBy(desc(supervisionLogs.meetingDate), desc(supervisionLogs.createdAt)),
      db
        .select()
        .from(revisionTickets)
        .where(eq(revisionTickets.userId, userId))
        .orderBy(asc(revisionTickets.priorityOrder), desc(revisionTickets.createdAt)),
      db
        .select()
        .from(microTasks)
        .where(
          and(eq(microTasks.userId, userId), eq(microTasks.projectId, project.id))
        )
        .orderBy(asc(microTasks.sortOrder), desc(microTasks.createdAt)),
    ]);

  const coreChapters = chapterRows
    .filter((row) => CORE_BAB_CODES.has(row.code))
    .map((row) => ({
      id: row.id,
      projectId: row.projectId,
      code: row.code,
      title: row.title,
      status: row.status,
      wordCount: row.wordCount,
      targetWordCount: row.targetWordCount,
      completionPercent: row.completionPercent,
      currentVersionLabel: row.currentVersionLabel,
      submittedForReviewAt: row.submittedForReviewAt
        ? row.submittedForReviewAt.toISOString()
        : null,
      sortOrder: row.sortOrder,
      updatedAt: row.updatedAt.toISOString(),
    }));

  return {
    projectId: project.id,
    chapters: coreChapters,
    snapshots: snapshotRows.map((row) => ({
      id: row.id,
      chapterId: row.chapterId,
      versionLabel: row.versionLabel,
      summaryNote: row.summaryNote,
      wordCount: row.wordCount,
      wordDelta: row.wordDelta,
      createdAt: row.createdAt.toISOString(),
    })),
    supervisors: supervisorRows.map((row) => ({
      id: row.id,
      projectId: row.projectId,
      fullName: row.fullName,
      nidnOrNip: row.nidnOrNip,
      roleLabel: row.roleLabel,
      researchInterests: row.researchInterests,
      communicationStyle: row.communicationStyle,
      preferredCitationStyle: row.preferredCitationStyle,
      technicalPreferences: row.technicalPreferences,
      alignmentChecklist: row.alignmentChecklist,
      fitScore: row.fitScore,
      isActiveAdvisor: row.isActiveAdvisor,
    })),
    logs: logRows.map((row) => ({
      id: row.id,
      projectId: row.projectId,
      supervisorId: row.supervisorId,
      chapterId: row.chapterId,
      snapshotId: row.snapshotId,
      meetingDate: row.meetingDate.toISOString(),
      agendaItems: row.agendaItems,
      supervisorNotes: row.supervisorNotes,
      nextActionSummary: row.nextActionSummary,
      createdAt: row.createdAt.toISOString(),
    })),
    tickets: ticketRows.map((row) => ({
      id: row.id,
      supervisionLogId: row.supervisionLogId,
      chapterId: row.chapterId,
      snapshotId: row.snapshotId,
      sourceFeedbackLine: row.sourceFeedbackLine,
      actionableInstruction: row.actionableInstruction,
      status: row.status,
      priorityOrder: row.priorityOrder,
      resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    })),
    microTasks: taskRows.map((row) => ({
      id: row.id,
      projectId: row.projectId,
      chapterId: row.chapterId,
      blockedByChapterId: row.blockedByChapterId,
      title: row.title,
      category: row.category,
      estimatedMinutes: row.estimatedMinutes,
      status: row.status,
      isWaitingTimeQueue: row.isWaitingTimeQueue,
      sortOrder: row.sortOrder,
      completedAt: row.completedAt ? row.completedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}

export async function getPustakaWorkspaceData(
  db: SkripsiDatabase,
  userId: string
): Promise<PustakaWorkspaceDto> {
  const project = await ensureUserWorkspace(db, userId);

  const [chapterRows, refRows, linkRows] = await Promise.all([
    db
      .select()
      .from(chapters)
      .where(
        and(eq(chapters.userId, userId), eq(chapters.projectId, project.id))
      )
      .orderBy(asc(chapters.sortOrder)),
    db
      .select()
      .from(referencesLibrary)
      .where(
        and(
          eq(referencesLibrary.userId, userId),
          eq(referencesLibrary.projectId, project.id)
        )
      )
      .orderBy(
        desc(referencesLibrary.publicationYear),
        desc(referencesLibrary.createdAt)
      ),
    db
      .select()
      .from(referenceLinks)
      .where(
        and(
          eq(referenceLinks.userId, userId),
          eq(referenceLinks.projectId, project.id)
        )
      )
      .orderBy(desc(referenceLinks.createdAt)),
  ]);

  const daftarPustakaRow = chapterRows.find(
    (ch) => ch.code === "DAFTAR_PUSTAKA"
  );

  return {
    projectId: project.id,
    daftarPustakaChapterId: daftarPustakaRow?.id ?? null,
    chapters: chapterRows
      .filter((ch) => CORE_BAB_CODES.has(ch.code))
      .map((row) => ({
        id: row.id,
        projectId: row.projectId,
        code: row.code,
        title: row.title,
        status: row.status,
        wordCount: row.wordCount,
        targetWordCount: row.targetWordCount,
        completionPercent: row.completionPercent,
        currentVersionLabel: row.currentVersionLabel,
        submittedForReviewAt: row.submittedForReviewAt
          ? row.submittedForReviewAt.toISOString()
          : null,
        sortOrder: row.sortOrder,
        updatedAt: row.updatedAt.toISOString(),
      })),
    references: refRows.map((row) => ({
      id: row.id,
      projectId: row.projectId,
      chapterId: row.chapterId,
      doi: row.doi,
      citationKey: row.citationKey,
      title: row.title,
      authors: row.authors,
      publicationYear: row.publicationYear,
      venueName: row.venueName,
      volume: row.volume,
      issue: row.issue,
      pages: row.pages,
      publisher: row.publisher,
      url: row.url,
      pdfAttachmentMeta: row.pdfAttachmentMeta ?? null,
      methodology: row.methodology,
      keyFindings: row.keyFindings,
      researchGap: row.researchGap,
      readStatus: row.readStatus,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
    links: linkRows.map((row) => ({
      id: row.id,
      projectId: row.projectId,
      sourceReferenceId: row.sourceReferenceId,
      targetReferenceId: row.targetReferenceId,
      relationType: row.relationType,
      sharedTopicOrMethod: row.sharedTopicOrMethod,
      gapSynthesisNote: row.gapSynthesisNote,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}

export async function getNaskahWorkspaceData(
  db: SkripsiDatabase,
  userId: string,
  studentName = "Mahasiswa"
): Promise<NaskahWorkspaceDto> {
  const project = await ensureUserWorkspace(db, userId);

  const [chapterRows, snapshotRows, assetRows, refRows, ticketRows] =
    await Promise.all([
      db
        .select()
        .from(chapters)
        .where(
          and(eq(chapters.userId, userId), eq(chapters.projectId, project.id))
        )
        .orderBy(asc(chapters.sortOrder)),
      db
        .select()
        .from(chapterSnapshots)
        .where(eq(chapterSnapshots.userId, userId))
        .orderBy(desc(chapterSnapshots.createdAt)),
      db
        .select()
        .from(technicalAssets)
        .where(eq(technicalAssets.userId, userId))
        .orderBy(desc(technicalAssets.createdAt)),
      db
        .select()
        .from(referencesLibrary)
        .where(
          and(
            eq(referencesLibrary.userId, userId),
            eq(referencesLibrary.projectId, project.id)
          )
        )
        .orderBy(asc(referencesLibrary.citationKey)),
      db
        .select()
        .from(revisionTickets)
        .where(eq(revisionTickets.userId, userId))
        .orderBy(
          asc(revisionTickets.priorityOrder),
          desc(revisionTickets.createdAt)
        ),
    ]);

  return {
    project: {
      id: project.id,
      validatedTitle: project.validatedTitle,
      dailyWordGoal: project.dailyWordGoal,
      campusTemplateConfig: project.campusTemplateConfig,
    },
    studentName,
    chapters: chapterRows.map((row) => ({
      id: row.id,
      projectId: row.projectId,
      code: row.code,
      title: row.title,
      status: row.status,
      contentMarkdown: row.contentMarkdown,
      contentJson: row.contentJson ?? null,
      wordCount: row.wordCount,
      targetWordCount: row.targetWordCount,
      completionPercent: row.completionPercent,
      currentVersionLabel: row.currentVersionLabel,
      submittedForReviewAt: row.submittedForReviewAt
        ? row.submittedForReviewAt.toISOString()
        : null,
      sortOrder: row.sortOrder,
      updatedAt: row.updatedAt.toISOString(),
    })),
    snapshots: snapshotRows.map((row) => ({
      id: row.id,
      chapterId: row.chapterId,
      versionLabel: row.versionLabel,
      summaryNote: row.summaryNote,
      contentMarkdown: row.contentMarkdown,
      wordCount: row.wordCount,
      wordDelta: row.wordDelta,
      isAutomatic: row.isAutomatic,
      createdAt: row.createdAt.toISOString(),
    })),
    assets: assetRows.map((row) => ({
      id: row.id,
      chapterId: row.chapterId,
      assetType: row.assetType,
      label: row.label,
      resourceUrl: row.resourceUrl,
      notes: row.notes,
      createdAt: row.createdAt.toISOString(),
    })),
    references: refRows.map((row) => ({
      id: row.id,
      projectId: row.projectId,
      chapterId: row.chapterId,
      doi: row.doi,
      citationKey: row.citationKey,
      title: row.title,
      authors: row.authors,
      publicationYear: row.publicationYear,
      venueName: row.venueName,
      volume: row.volume,
      issue: row.issue,
      pages: row.pages,
      publisher: row.publisher,
      url: row.url,
      pdfAttachmentMeta: row.pdfAttachmentMeta ?? null,
      methodology: row.methodology,
      keyFindings: row.keyFindings,
      researchGap: row.researchGap,
      readStatus: row.readStatus,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
    openTickets: ticketRows
      .filter((t) => t.status !== "SELESAI")
      .map((row) => ({
        id: row.id,
        supervisionLogId: row.supervisionLogId,
        chapterId: row.chapterId,
        snapshotId: row.snapshotId,
        sourceFeedbackLine: row.sourceFeedbackLine,
        actionableInstruction: row.actionableInstruction,
        status: row.status,
        priorityOrder: row.priorityOrder,
        resolvedAt: null,
        createdAt: row.createdAt.toISOString(),
      })),
  };
}

/**
 * Mengambil kartu progres ringkas berdasarkan kode undangan publik.
 * HANYA melakukan SELECT pada kolom aman privasi (tanpa isi naskah, tanpa log/tiket, tanpa biaya).
 */
export async function getPublicBuddyCardByCode(
  db: SkripsiDatabase,
  rawCode: string
): Promise<PublicBuddyCardDto | null> {
  const cleanCode = rawCode.trim().toUpperCase();
  if (!cleanCode || cleanCode.startsWith("LINK:")) {
    return null;
  }

  const shareRows = await db
    .select({
      ownerUserId: buddyConnections.ownerUserId,
      inviteCode: buddyConnections.inviteCode,
      buddyDisplayName: buddyConnections.buddyDisplayName,
      lastCheckInAt: buddyConnections.lastCheckInAt,
      lastStatusMessage: buddyConnections.lastStatusMessage,
      isActive: buddyConnections.isActive,
    })
    .from(buddyConnections)
    .where(
      and(
        eq(buddyConnections.inviteCode, cleanCode),
        isNull(buddyConnections.buddyUserId),
        eq(buddyConnections.isActive, true)
      )
    )
    .limit(1);

  const share = shareRows[0];
  if (!share) {
    return null;
  }

  const [userRows, projectRows, sessionRows] = await Promise.all([
    db
      .select({
        name: users.name,
        university: users.university,
      })
      .from(users)
      .where(eq(users.id, share.ownerUserId))
      .limit(1),
    db
      .select({
        id: thesisProjects.id,
        validatedTitle: thesisProjects.validatedTitle,
      })
      .from(thesisProjects)
      .where(eq(thesisProjects.userId, share.ownerUserId))
      .orderBy(asc(thesisProjects.createdAt))
      .limit(1),
    db
      .select({
        createdAt: writingRhythmSessions.createdAt,
        focusMinutes: writingRhythmSessions.focusMinutes,
        wordsWritten: writingRhythmSessions.wordsWritten,
      })
      .from(writingRhythmSessions)
      .where(eq(writingRhythmSessions.userId, share.ownerUserId))
      .orderBy(desc(writingRhythmSessions.createdAt))
      .limit(60),
  ]);

  const ownerUser = userRows[0];
  const ownerProject = projectRows[0];
  if (!ownerUser || !ownerProject) {
    return null;
  }

  const chapterRows = await db
    .select({
      code: chapters.code,
      title: chapters.title,
      status: chapters.status,
      completionPercent: chapters.completionPercent,
    })
    .from(chapters)
    .where(
      and(
        eq(chapters.userId, share.ownerUserId),
        eq(chapters.projectId, ownerProject.id)
      )
    )
    .orderBy(asc(chapters.sortOrder));

  const coreChapters = chapterRows.filter((ch) => CORE_BAB_CODES.has(ch.code));
  const overallProgressPercent =
    coreChapters.length > 0
      ? Math.round(
          coreChapters.reduce((sum, ch) => sum + ch.completionPercent, 0) /
            coreChapters.length
        )
      : 0;

  const stats = summarizeRhythmStats(sessionRows, share.lastCheckInAt);
  const displayName = share.buddyDisplayName || ownerUser.name;
  const shortTopic =
    ownerProject.validatedTitle.length > 78
      ? `${ownerProject.validatedTitle.slice(0, 75)}…`
      : ownerProject.validatedTitle;

  return {
    inviteCode: share.inviteCode,
    displayName,
    initials: buildInitials(displayName),
    university: ownerUser.university,
    shortProjectTopic: shortTopic,
    overallProgressPercent,
    weeklyStreakDays: stats.weeklyStreakDays,
    checkedInToday: stats.checkedInToday,
    lastCheckInAt: share.lastCheckInAt
      ? share.lastCheckInAt.toISOString()
      : null,
    lastStatusMessage: share.lastStatusMessage,
    chapters: coreChapters,
  };
}

export async function getRitmeWorkspaceData(
  db: SkripsiDatabase,
  userId: string
): Promise<RitmeWorkspaceDto> {
  const project = await ensureUserWorkspace(db, userId);

  const [chapterRows, sessionRows, buddyRows, expenseRows] = await Promise.all([
    db
      .select()
      .from(chapters)
      .where(
        and(eq(chapters.userId, userId), eq(chapters.projectId, project.id))
      )
      .orderBy(asc(chapters.sortOrder)),
    db
      .select()
      .from(writingRhythmSessions)
      .where(eq(writingRhythmSessions.userId, userId))
      .orderBy(desc(writingRhythmSessions.createdAt))
      .limit(120),
    db
      .select()
      .from(buddyConnections)
      .where(eq(buddyConnections.ownerUserId, userId))
      .orderBy(asc(buddyConnections.createdAt)),
    db
      .select()
      .from(operationalExpenses)
      .where(
        and(
          eq(operationalExpenses.userId, userId),
          eq(operationalExpenses.projectId, project.id)
        )
      )
      .orderBy(desc(operationalExpenses.spentAt), desc(operationalExpenses.createdAt)),
  ]);

  const ownRow = buddyRows.find((b) => b.buddyUserId === null) ?? null;
  const peerRows = buddyRows
    .filter((b) => b.buddyUserId !== null && b.isActive)
    .slice(0, 2);

  // Ambil kode publik dari buddyUserId yang diikuti
  const connectedBuddies: ConnectedPeerBuddyDto[] = [];
  for (const peer of peerRows) {
    if (!peer.buddyUserId) continue;
    const targetOwnShare = await db
      .select({ inviteCode: buddyConnections.inviteCode })
      .from(buddyConnections)
      .where(
        and(
          eq(buddyConnections.ownerUserId, peer.buddyUserId),
          isNull(buddyConnections.buddyUserId),
          eq(buddyConnections.isActive, true)
        )
      )
      .limit(1);

    const peerCode = targetOwnShare[0]?.inviteCode;
    if (!peerCode) continue;
    const card = await getPublicBuddyCardByCode(db, peerCode);
    if (card) {
      connectedBuddies.push({
        connectionId: peer.id,
        peerInviteCode: peerCode,
        card,
      });
    }
  }

  const rhythmSummary = summarizeRhythmStats(
    sessionRows,
    ownRow?.lastCheckInAt ?? null
  );
  const totalSpentIdr = expenseRows.reduce((sum, r) => sum + r.amountIdr, 0);

  return {
    projectId: project.id,
    dailyWordGoal: project.dailyWordGoal,
    totalBudgetCapIdr: project.totalBudgetCapIdr,
    totalSpentIdr,
    chapters: chapterRows
      .filter((c) => CORE_BAB_CODES.has(c.code))
      .map((row) => ({
        id: row.id,
        projectId: row.projectId,
        code: row.code,
        title: row.title,
        status: row.status,
        wordCount: row.wordCount,
        targetWordCount: row.targetWordCount,
        completionPercent: row.completionPercent,
        currentVersionLabel: row.currentVersionLabel,
        submittedForReviewAt: row.submittedForReviewAt
          ? row.submittedForReviewAt.toISOString()
          : null,
        sortOrder: row.sortOrder,
        updatedAt: row.updatedAt.toISOString(),
      })),
    sessions: sessionRows.map((row) => ({
      id: row.id,
      chapterId: row.chapterId,
      wordsWritten: row.wordsWritten,
      dailyGoalTarget: row.dailyGoalTarget,
      goalUnlocked: row.goalUnlocked,
      focusMinutes: row.focusMinutes,
      pomodoroCycles: row.pomodoroCycles,
      moodCheckIn: row.moodCheckIn,
      createdAt: row.createdAt.toISOString(),
    })),
    streakStats: {
      weeklyStreakDays: rhythmSummary.weeklyStreakDays,
      checkedInToday: rhythmSummary.checkedInToday,
      todayFocusMinutes: rhythmSummary.todayFocusMinutes,
      todayWordsWritten: rhythmSummary.todayWordsWritten,
    },
    heatmap28Days: rhythmSummary.heatmap28Days,
    ownShareProfile: ownRow
      ? {
          id: ownRow.id,
          inviteCode: ownRow.inviteCode,
          isActive: ownRow.isActive,
          lastCheckInAt: ownRow.lastCheckInAt
            ? ownRow.lastCheckInAt.toISOString()
            : null,
          lastStatusMessage: ownRow.lastStatusMessage,
        }
      : null,
    connectedBuddies,
    expenses: expenseRows.map((row) => ({
      id: row.id,
      projectId: row.projectId,
      category: row.category,
      itemDescription: row.itemDescription,
      amountIdr: row.amountIdr,
      vendorOrNotes: row.vendorOrNotes,
      spentAt: row.spentAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
    })),
  };
}
