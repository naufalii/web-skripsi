import { zValidator } from "@hono/zod-validator";
import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import {
  chapterSnapshots,
  chapters,
  technicalAssets,
  thesisProjects,
} from "@/db/schema";
import { ensureUserWorkspace } from "@/server/bootstrap";
import {
  requireAuth,
  type AuthenticatedEnv,
} from "@/server/middleware/auth";
import { getNaskahWorkspaceData } from "@/server/queries";

function countMarkdownWords(markdown: string): number {
  const plain = markdown
    .replace(/[#>*_`~-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return 0;
  return plain.split(" ").length;
}

const autosaveChapterSchema = z.object({
  contentMarkdown: z.string(),
  contentJson: z.record(z.unknown()).nullable().optional(),
  targetWordCount: z.number().int().min(50).max(50000).optional(),
});

const updateTemplateSchema = z.object({
  fontFamily: z.enum(["Times New Roman", "Arial"]),
  fontSizePt: z.number().int().min(10).max(14),
  lineSpacing: z.union([z.literal(1.5), z.literal(2.0)]),
  marginTopCm: z.number().min(1).max(6),
  marginLeftCm: z.number().min(1).max(6),
  marginBottomCm: z.number().min(1).max(6),
  marginRightCm: z.number().min(1).max(6),
  headingStyle: z.enum(["ROMAWI_DESIMAL", "ANGKA_BERTINGKAT"]),
  autoCaptionPrefixFigure: z.string().min(2).max(20),
  autoCaptionPrefixTable: z.string().min(2).max(20),
  pageNumberPosition: z.enum(["BAWAH_TENGAH", "KANAN_ATAS_BAB_LANJUTAN"]),
  dailyWordGoal: z.number().int().min(50).max(5000).optional(),
});

const createSnapshotSchema = z.object({
  chapterId: z.string().uuid(),
  summaryNote: z.string().min(2).max(200),
  contentMarkdown: z.string(),
  isAutomatic: z.boolean().optional(),
});

const createAssetSchema = z.object({
  chapterId: z.string().uuid(),
  assetType: z.enum([
    "GITHUB_REPO",
    "SKRIP_EKSPERIMEN",
    "LOG_BENCHMARK",
    "DATASET",
    "DIAGRAM_ARSITEKTUR",
  ]),
  label: z.string().min(2),
  resourceUrl: z.string().min(4),
  notes: z.string().nullable().optional(),
});

function buildChapterSlug(code: string): string {
  return code.toLowerCase().replace("_", "");
}

export const naskahRoutes = new Hono<AuthenticatedEnv>()
  .use("*", requireAuth)
  .get("/", async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const userName = c.get("userName");
    const data = await getNaskahWorkspaceData(db, userId, userName);
    return c.json(data);
  })
  .patch(
    "/chapters/:id",
    zValidator("json", autosaveChapterSchema),
    async (c) => {
      const db = c.get("db");
      const userId = c.get("userId");
      const id = c.req.param("id");
      const body = c.req.valid("json");

      const existingRows = await db
        .select()
        .from(chapters)
        .where(and(eq(chapters.id, id), eq(chapters.userId, userId)))
        .limit(1);

      const current = existingRows[0];
      if (!current) {
        return c.json({ error: "Bab naskah tidak ditemukan." }, 404);
      }

      const wordCount = countMarkdownWords(body.contentMarkdown);
      const targetWords = body.targetWordCount ?? current.targetWordCount;
      const computedPercent =
        current.status === "DISETUJUI"
          ? 100
          : Math.min(100, Math.round((wordCount / Math.max(1, targetWords)) * 100));

      const [updated] = await db
        .update(chapters)
        .set({
          contentMarkdown: body.contentMarkdown,
          ...(body.contentJson !== undefined
            ? { contentJson: body.contentJson }
            : {}),
          ...(body.targetWordCount !== undefined
            ? { targetWordCount: body.targetWordCount }
            : {}),
          wordCount,
          completionPercent: computedPercent,
          updatedAt: new Date(),
        })
        .where(and(eq(chapters.id, id), eq(chapters.userId, userId)))
        .returning();

      return c.json({
        ok: true,
        id: updated?.id ?? id,
        wordCount,
        completionPercent: computedPercent,
        updatedAt: (updated?.updatedAt ?? new Date()).toISOString(),
      });
    }
  )
  .patch(
    "/template",
    zValidator("json", updateTemplateSchema),
    async (c) => {
      const db = c.get("db");
      const userId = c.get("userId");
      const body = c.req.valid("json");
      const project = await ensureUserWorkspace(db, userId);

      const { dailyWordGoal, ...templateConfig } = body;

      await db
        .update(thesisProjects)
        .set({
          campusTemplateConfig: templateConfig,
          headingNumberingStyle: templateConfig.headingStyle,
          ...(dailyWordGoal !== undefined ? { dailyWordGoal } : {}),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(thesisProjects.id, project.id),
            eq(thesisProjects.userId, userId)
          )
        );

      return c.json({ ok: true });
    }
  )
  .post(
    "/snapshots",
    zValidator("json", createSnapshotSchema),
    async (c) => {
      const db = c.get("db");
      const userId = c.get("userId");
      const body = c.req.valid("json");

      const [chapterRow] = await db
        .select()
        .from(chapters)
        .where(
          and(eq(chapters.id, body.chapterId), eq(chapters.userId, userId))
        )
        .limit(1);

      if (!chapterRow) {
        return c.json({ error: "Bab tidak ditemukan." }, 404);
      }

      const prevSnapshots = await db
        .select()
        .from(chapterSnapshots)
        .where(
          and(
            eq(chapterSnapshots.chapterId, body.chapterId),
            eq(chapterSnapshots.userId, userId)
          )
        )
        .orderBy(desc(chapterSnapshots.createdAt));

      const now = new Date();
      const datePart = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, "0")}.${String(now.getDate()).padStart(2, "0")}`;
      const baseLabel = `v${datePart}-${buildChapterSlug(chapterRow.code)}`;
      const sameDayCount = prevSnapshots.filter((s) =>
        s.versionLabel.startsWith(baseLabel)
      ).length;
      const versionLabel =
        sameDayCount === 0 ? baseLabel : `${baseLabel}-r${sameDayCount + 1}`;

      const wordCount = countMarkdownWords(body.contentMarkdown);
      const previousWords = prevSnapshots[0]?.wordCount ?? 0;
      const wordDelta = wordCount - previousWords;

      const [inserted] = await db
        .insert(chapterSnapshots)
        .values({
          userId,
          chapterId: body.chapterId,
          versionLabel,
          summaryNote: body.summaryNote.trim(),
          contentMarkdown: body.contentMarkdown,
          wordCount,
          wordDelta,
          isAutomatic: body.isAutomatic ?? false,
        })
        .returning();

      if (!inserted) {
        return c.json({ error: "Gagal menyimpan snapshot versi." }, 500);
      }

      await db
        .update(chapters)
        .set({
          currentVersionLabel: versionLabel,
          contentMarkdown: body.contentMarkdown,
          wordCount,
          updatedAt: now,
        })
        .where(eq(chapters.id, body.chapterId));

      return c.json({
        snapshot: {
          id: inserted.id,
          chapterId: inserted.chapterId,
          versionLabel: inserted.versionLabel,
          summaryNote: inserted.summaryNote,
          contentMarkdown: inserted.contentMarkdown,
          wordCount: inserted.wordCount,
          wordDelta: inserted.wordDelta,
          isAutomatic: inserted.isAutomatic,
          createdAt: inserted.createdAt.toISOString(),
        },
      });
    }
  )
  .delete("/snapshots/:id", async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const id = c.req.param("id");

    await db
      .delete(chapterSnapshots)
      .where(
        and(eq(chapterSnapshots.id, id), eq(chapterSnapshots.userId, userId))
      );

    return c.json({ ok: true, id });
  })
  .post("/assets", zValidator("json", createAssetSchema), async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const body = c.req.valid("json");

    const [inserted] = await db
      .insert(technicalAssets)
      .values({
        userId,
        chapterId: body.chapterId,
        assetType: body.assetType,
        label: body.label.trim(),
        resourceUrl: body.resourceUrl.trim(),
        notes: body.notes?.trim() || null,
      })
      .returning();

    if (!inserted) {
      return c.json({ error: "Gagal menyimpan tautan aset teknis." }, 500);
    }

    return c.json({
      asset: {
        id: inserted.id,
        chapterId: inserted.chapterId,
        assetType: inserted.assetType,
        label: inserted.label,
        resourceUrl: inserted.resourceUrl,
        notes: inserted.notes,
        createdAt: inserted.createdAt.toISOString(),
      },
    });
  })
  .patch(
    "/assets/:id",
    zValidator("json", createAssetSchema.partial()),
    async (c) => {
      const db = c.get("db");
      const userId = c.get("userId");
      const id = c.req.param("id");
      const body = c.req.valid("json");

      const [updated] = await db
        .update(technicalAssets)
        .set({
          ...body,
          updatedAt: new Date(),
        })
        .where(
          and(eq(technicalAssets.id, id), eq(technicalAssets.userId, userId))
        )
        .returning();

      if (!updated) {
        return c.json({ error: "Aset teknis tidak ditemukan." }, 404);
      }

      return c.json({ ok: true, id: updated.id });
    }
  )
  .delete("/assets/:id", async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const id = c.req.param("id");

    await db
      .delete(technicalAssets)
      .where(
        and(eq(technicalAssets.id, id), eq(technicalAssets.userId, userId))
      );

    return c.json({ ok: true, id });
  });
