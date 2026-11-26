import { zValidator } from "@hono/zod-validator";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { getDb, isDatabaseConfigured } from "@/db";
import {
  buddyConnections,
  operationalExpenses,
  thesisProjects,
  writingRhythmSessions,
} from "@/db/schema";
import { ensureUserWorkspace } from "@/server/bootstrap";
import {
  requireAuth,
  type AuthenticatedEnv,
} from "@/server/middleware/auth";
import {
  getPublicBuddyCardByCode,
  getRitmeWorkspaceData,
} from "@/server/queries";

function generateInviteCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `SKR-${suffix}`;
}

const createSessionSchema = z.object({
  chapterId: z.string().uuid().nullable().optional(),
  focusMinutes: z.number().int().min(1).max(240),
  wordsWritten: z.number().int().min(0).max(20000).optional(),
  pomodoroCycles: z.number().int().min(1).max(12).optional(),
  moodCheckIn: z.string().max(160).nullable().optional(),
});

const manageInviteSchema = z.object({
  rotateCode: z.boolean().optional(),
  isActive: z.boolean().optional(),
  statusMessage: z.string().max(140).nullable().optional(),
  checkInNow: z.boolean().optional(),
});

const connectBuddySchema = z.object({
  inviteCode: z.string().min(4).max(24),
});

const updateBudgetCapSchema = z.object({
  totalBudgetCapIdr: z.number().int().min(0).max(500_000_000),
});

const expenseBodySchema = z.object({
  category: z.enum([
    "CETAK_JILID_REVISI",
    "HOSTING_CLOUD_DOMAIN",
    "KUESIONER_RESPONDEN",
    "LAINNYA",
  ]),
  itemDescription: z.string().min(2).max(200),
  amountIdr: z.number().int().min(500).max(100_000_000),
  vendorOrNotes: z.string().max(240).nullable().optional(),
  spentAt: z.string().optional(),
});

export const ritmeRoutes = new Hono<AuthenticatedEnv>()
  // Endpoint Publik Read-Only Tanpa Login (Batas Privasi Ketat)
  .get("/public/:code", async (c) => {
    if (!isDatabaseConfigured()) {
      return c.json(
        { error: "Layanan basis data belum dikonfigurasi." },
        503
      );
    }

    const code = c.req.param("code");
    const card = await getPublicBuddyCardByCode(getDb(), code);

    if (!card) {
      return c.json(
        {
          error:
            "Kartu akuntabilitas tidak ditemukan atau pemilik telah menonaktifkan tautan berbagi.",
        },
        404
      );
    }

    return c.json({ card });
  })
  // Seluruh endpoint di bawah ini wajib terautentikasi
  .get("/", requireAuth, async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const data = await getRitmeWorkspaceData(db, userId);
    return c.json(data);
  })
  .post(
    "/sessions",
    requireAuth,
    zValidator("json", createSessionSchema),
    async (c) => {
      const db = c.get("db");
      const userId = c.get("userId");
      const body = c.req.valid("json");
      const project = await ensureUserWorkspace(db, userId);

      const words = body.wordsWritten ?? 0;
      const [inserted] = await db
        .insert(writingRhythmSessions)
        .values({
          userId,
          chapterId: body.chapterId ?? null,
          focusMinutes: body.focusMinutes,
          wordsWritten: words,
          dailyGoalTarget: project.dailyWordGoal,
          goalUnlocked: words >= project.dailyWordGoal,
          pomodoroCycles: body.pomodoroCycles ?? 1,
          moodCheckIn: body.moodCheckIn?.trim() || null,
        })
        .returning();

      if (!inserted) {
        return c.json({ error: "Gagal mencatat sesi fokus." }, 500);
      }

      // Perbarui waktu check-in terakhir pada kartu berbagi jika sudah ada
      await db
        .update(buddyConnections)
        .set({
          lastCheckInAt: new Date(),
          ...(body.moodCheckIn?.trim()
            ? { lastStatusMessage: body.moodCheckIn.trim() }
            : {}),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(buddyConnections.ownerUserId, userId),
            isNull(buddyConnections.buddyUserId)
          )
        );

      return c.json({
        session: {
          id: inserted.id,
          chapterId: inserted.chapterId,
          wordsWritten: inserted.wordsWritten,
          dailyGoalTarget: inserted.dailyGoalTarget,
          goalUnlocked: inserted.goalUnlocked,
          focusMinutes: inserted.focusMinutes,
          pomodoroCycles: inserted.pomodoroCycles,
          moodCheckIn: inserted.moodCheckIn,
          createdAt: inserted.createdAt.toISOString(),
        },
      });
    }
  )
  .delete("/sessions/:id", requireAuth, async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const id = c.req.param("id");

    await db
      .delete(writingRhythmSessions)
      .where(
        and(
          eq(writingRhythmSessions.id, id),
          eq(writingRhythmSessions.userId, userId)
        )
      );

    return c.json({ ok: true, id });
  })
  .post(
    "/buddies/invite",
    requireAuth,
    zValidator("json", manageInviteSchema),
    async (c) => {
      const db = c.get("db");
      const userId = c.get("userId");
      const userName = c.get("userName");
      const body = c.req.valid("json");

      const existingRows = await db
        .select()
        .from(buddyConnections)
        .where(
          and(
            eq(buddyConnections.ownerUserId, userId),
            isNull(buddyConnections.buddyUserId)
          )
        )
        .limit(1);

      const existing = existingRows[0];

      if (!existing) {
        const inviteCode = generateInviteCode();
        const [created] = await db
          .insert(buddyConnections)
          .values({
            ownerUserId: userId,
            buddyUserId: null,
            buddyDisplayName: userName,
            inviteCode,
            isActive: body.isActive ?? true,
            lastCheckInAt: body.checkInNow ? new Date() : null,
            lastStatusMessage: body.statusMessage?.trim() || null,
          })
          .returning();

        if (!created) {
          return c.json({ error: "Gagal membuat kode undangan." }, 500);
        }

        return c.json({
          profile: {
            id: created.id,
            inviteCode: created.inviteCode,
            isActive: created.isActive,
            lastCheckInAt: created.lastCheckInAt
              ? created.lastCheckInAt.toISOString()
              : null,
            lastStatusMessage: created.lastStatusMessage,
          },
        });
      }

      const nextCode = body.rotateCode
        ? generateInviteCode()
        : existing.inviteCode;

      const [updated] = await db
        .update(buddyConnections)
        .set({
          inviteCode: nextCode,
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
          ...(body.checkInNow ? { lastCheckInAt: new Date() } : {}),
          ...(body.statusMessage !== undefined
            ? { lastStatusMessage: body.statusMessage?.trim() || null }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(buddyConnections.id, existing.id))
        .returning();

      return c.json({
        profile: {
          id: updated?.id ?? existing.id,
          inviteCode: updated?.inviteCode ?? nextCode,
          isActive: updated?.isActive ?? existing.isActive,
          lastCheckInAt: updated?.lastCheckInAt
            ? updated.lastCheckInAt.toISOString()
            : null,
          lastStatusMessage:
            updated?.lastStatusMessage ?? existing.lastStatusMessage,
        },
      });
    }
  )
  .post(
    "/buddies/connect",
    requireAuth,
    zValidator("json", connectBuddySchema),
    async (c) => {
      const db = c.get("db");
      const userId = c.get("userId");
      const rawCode = c.req.valid("json").inviteCode.trim().toUpperCase();

      const targetRows = await db
        .select()
        .from(buddyConnections)
        .where(
          and(
            eq(buddyConnections.inviteCode, rawCode),
            isNull(buddyConnections.buddyUserId),
            eq(buddyConnections.isActive, true)
          )
        )
        .limit(1);

      const target = targetRows[0];
      if (!target) {
        return c.json(
          {
            error:
              "Kode undangan tidak ditemukan atau rekan belum mengaktifkan berbagi progres.",
          },
          404
        );
      }

      if (target.ownerUserId === userId) {
        return c.json(
          { error: "Anda tidak dapat menautkan kode undangan milik sendiri." },
          400
        );
      }

      const currentPeers = await db
        .select()
        .from(buddyConnections)
        .where(
          and(
            eq(buddyConnections.ownerUserId, userId),
            isNotNull(buddyConnections.buddyUserId),
            eq(buddyConnections.isActive, true)
          )
        );

      if (currentPeers.some((p) => p.buddyUserId === target.ownerUserId)) {
        return c.json(
          { error: "Rekan skripsi tersebut sudah ada di lingkar akuntabilitas Anda." },
          400
        );
      }

      if (currentPeers.length >= 2) {
        return c.json(
          {
            error:
              "Lingkar akuntabilitas dibatasi maksimal 2 rekan aktif agar tetap fokus.",
          },
          400
        );
      }

      const uniqueLinkKey = `LINK:${userId.slice(0, 8)}:${target.ownerUserId.slice(0, 8)}:${Date.now().toString(36)}`;

      const [inserted] = await db
        .insert(buddyConnections)
        .values({
          ownerUserId: userId,
          buddyUserId: target.ownerUserId,
          buddyDisplayName: target.buddyDisplayName,
          inviteCode: uniqueLinkKey,
          isActive: true,
        })
        .returning();

      return c.json({ ok: true, id: inserted?.id ?? "" });
    }
  )
  .delete("/buddies/:id", requireAuth, async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const id = c.req.param("id");

    await db
      .delete(buddyConnections)
      .where(
        and(
          eq(buddyConnections.id, id),
          eq(buddyConnections.ownerUserId, userId),
          isNotNull(buddyConnections.buddyUserId)
        )
      );

    return c.json({ ok: true, id });
  })
  .patch(
    "/budget-cap",
    requireAuth,
    zValidator("json", updateBudgetCapSchema),
    async (c) => {
      const db = c.get("db");
      const userId = c.get("userId");
      const { totalBudgetCapIdr } = c.req.valid("json");
      const project = await ensureUserWorkspace(db, userId);

      await db
        .update(thesisProjects)
        .set({
          totalBudgetCapIdr,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(thesisProjects.id, project.id),
            eq(thesisProjects.userId, userId)
          )
        );

      return c.json({ ok: true, totalBudgetCapIdr });
    }
  )
  .post(
    "/expenses",
    requireAuth,
    zValidator("json", expenseBodySchema),
    async (c) => {
      const db = c.get("db");
      const userId = c.get("userId");
      const body = c.req.valid("json");
      const project = await ensureUserWorkspace(db, userId);

      const [inserted] = await db
        .insert(operationalExpenses)
        .values({
          userId,
          projectId: project.id,
          category: body.category,
          itemDescription: body.itemDescription.trim(),
          amountIdr: body.amountIdr,
          vendorOrNotes: body.vendorOrNotes?.trim() || null,
          spentAt: body.spentAt ? new Date(body.spentAt) : new Date(),
        })
        .returning();

      if (!inserted) {
        return c.json({ error: "Gagal mencatat pengeluaran skripsi." }, 500);
      }

      return c.json({
        expense: {
          id: inserted.id,
          projectId: inserted.projectId,
          category: inserted.category,
          itemDescription: inserted.itemDescription,
          amountIdr: inserted.amountIdr,
          vendorOrNotes: inserted.vendorOrNotes,
          spentAt: inserted.spentAt.toISOString(),
          createdAt: inserted.createdAt.toISOString(),
        },
      });
    }
  )
  .patch(
    "/expenses/:id",
    requireAuth,
    zValidator("json", expenseBodySchema.partial()),
    async (c) => {
      const db = c.get("db");
      const userId = c.get("userId");
      const id = c.req.param("id");
      const body = c.req.valid("json");

      const [updated] = await db
        .update(operationalExpenses)
        .set({
          ...(body.category !== undefined ? { category: body.category } : {}),
          ...(body.itemDescription !== undefined
            ? { itemDescription: body.itemDescription.trim() }
            : {}),
          ...(body.amountIdr !== undefined
            ? { amountIdr: body.amountIdr }
            : {}),
          ...(body.vendorOrNotes !== undefined
            ? { vendorOrNotes: body.vendorOrNotes?.trim() || null }
            : {}),
          ...(body.spentAt !== undefined
            ? { spentAt: new Date(body.spentAt) }
            : {}),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(operationalExpenses.id, id),
            eq(operationalExpenses.userId, userId)
          )
        )
        .returning();

      if (!updated) {
        return c.json({ error: "Catatan pengeluaran tidak ditemukan." }, 404);
      }

      return c.json({ ok: true, id: updated.id });
    }
  )
  .delete("/expenses/:id", requireAuth, async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const id = c.req.param("id");

    await db
      .delete(operationalExpenses)
      .where(
        and(
          eq(operationalExpenses.id, id),
          eq(operationalExpenses.userId, userId)
        )
      );

    return c.json({ ok: true, id });
  });
