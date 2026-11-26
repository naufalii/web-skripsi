import { asc, eq } from "drizzle-orm";
import type { SkripsiDatabase } from "@/db";
import { chapters, DEFAULT_CAMPUS_TEMPLATE, thesisProjects } from "@/db/schema";

const STARTER_CHAPTERS = [
  {
    code: "ABSTRAK" as const,
    title: "Abstrak",
    targetWordCount: 300,
    sortOrder: 0,
    currentVersionLabel: "Belum ada versi",
  },
  {
    code: "BAB_1" as const,
    title: "Bab I Pendahuluan",
    targetWordCount: 1800,
    sortOrder: 1,
    currentVersionLabel: "Belum ada versi",
  },
  {
    code: "BAB_2" as const,
    title: "Bab II Tinjauan Pustaka",
    targetWordCount: 3500,
    sortOrder: 2,
    currentVersionLabel: "Belum ada versi",
  },
  {
    code: "BAB_3" as const,
    title: "Bab III Metodologi Penelitian",
    targetWordCount: 2600,
    sortOrder: 3,
    currentVersionLabel: "Belum ada versi",
  },
  {
    code: "BAB_4" as const,
    title: "Bab IV Hasil dan Pembahasan",
    targetWordCount: 3200,
    sortOrder: 4,
    currentVersionLabel: "Belum ada versi",
  },
  {
    code: "BAB_5" as const,
    title: "Bab V Kesimpulan dan Saran",
    targetWordCount: 1200,
    sortOrder: 5,
    currentVersionLabel: "Belum ada versi",
  },
  {
    code: "DAFTAR_PUSTAKA" as const,
    title: "Daftar Pustaka",
    targetWordCount: 800,
    sortOrder: 6,
    currentVersionLabel: "Belum ada versi",
  },
] as const;

/**
 * Memastikan setiap pengguna terautentikasi selalu memiliki minimal satu
 * proyek skripsi dan struktur Abstrak, Bab I sampai Bab V, serta Daftar Pustaka di PostgreSQL.
 */
export async function ensureUserWorkspace(
  db: SkripsiDatabase,
  userId: string
) {
  const existingProjects = await db
    .select()
    .from(thesisProjects)
    .where(eq(thesisProjects.userId, userId))
    .orderBy(asc(thesisProjects.createdAt))
    .limit(1);

  let project = existingProjects[0];

  if (!project) {
    const inserted = await db
      .insert(thesisProjects)
      .values({
        userId,
        validatedTitle: "Belum ada judul",
        workingSubtitle: null,
        initialAssets: [],
        problemStatements: [],
        researchObjectives: [],
        scopeLimitations: [],
        campusTemplateConfig: DEFAULT_CAMPUS_TEMPLATE,
        dailyWordGoal: 350,
        totalBudgetCapIdr: 0,
      })
      .returning();

    project = inserted[0];
    if (!project) {
      throw new Error("Gagal membuat proyek skripsi awal di basis data.");
    }
  }

  const existingChapters = await db
    .select()
    .from(chapters)
    .where(eq(chapters.projectId, project.id))
    .orderBy(asc(chapters.sortOrder));

  const existingCodes = new Set(existingChapters.map((c) => c.code));
  const missingChapters = STARTER_CHAPTERS.filter(
    (ch) => !existingCodes.has(ch.code)
  );

  if (missingChapters.length > 0) {
    await db.insert(chapters).values(
      missingChapters.map((ch) => ({
        userId,
        projectId: project.id,
        code: ch.code,
        title: ch.title,
        status: "DRAF" as const,
        wordCount: 0,
        targetWordCount: ch.targetWordCount,
        completionPercent: 0,
        currentVersionLabel: ch.currentVersionLabel,
        sortOrder: ch.sortOrder,
      }))
    );
  }

  return project;
}
