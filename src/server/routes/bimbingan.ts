import { zValidator } from "@hono/zod-validator";
import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import {
  chapters,
  microTasks,
  revisionTickets,
  supervisionLogs,
} from "@/db/schema";
import { ensureUserWorkspace } from "@/server/bootstrap";
import {
  requireAuth,
  type AuthenticatedEnv,
} from "@/server/middleware/auth";
import { getBimbinganWorkspaceData } from "@/server/queries";

const updateChapterStatusSchema = z.object({
  status: z.enum(["DRAF", "MENUNGGU_KOREKSI_DOSEN", "REVISI", "DISETUJUI"]),
  completionPercent: z.number().int().min(0).max(100).optional(),
});

const agendaItemSchema = z.object({
  id: z.string().min(1),
  blocker: z.string().min(1),
  proposedSolution: z.string().min(1),
  linkedVersionLabel: z.string().optional(),
});

const createLogSchema = z.object({
  supervisorId: z.string().uuid().nullable().optional(),
  chapterId: z.string().uuid().nullable().optional(),
  snapshotId: z.string().uuid().nullable().optional(),
  meetingDate: z.string().min(4),
  agendaItems: z.array(agendaItemSchema),
  supervisorNotes: z.string().min(3),
  nextActionSummary: z.string().nullable().optional(),
});

const createTicketSchema = z.object({
  supervisionLogId: z.string().uuid().optional(),
  chapterId: z.string().uuid(),
  snapshotId: z.string().uuid().nullable().optional(),
  sourceFeedbackLine: z.string().min(3),
  actionableInstruction: z.string().min(3),
  priorityOrder: z.number().int().optional(),
});

const updateTicketSchema = z.object({
  status: z.enum(["TERBUKA", "DIKERJAKAN", "SELESAI"]).optional(),
  actionableInstruction: z.string().min(3).optional(),
  priorityOrder: z.number().int().optional(),
});

const createMicroTaskSchema = z.object({
  chapterId: z.string().uuid().nullable().optional(),
  title: z.string().min(3),
  category: z.enum([
    "PENULISAN",
    "PUSTAKA",
    "IMPLEMENTASI_KODE",
    "OLAH_DATA",
    "REVISI_DOSEN",
    "ADMINISTRASI",
  ]),
  estimatedMinutes: z.number().int().min(10).max(120),
  isWaitingTimeQueue: z.boolean(),
});

const updateMicroTaskSchema = z.object({
  status: z.enum(["ANTREAN", "DIKERJAKAN", "SELESAI"]).optional(),
  title: z.string().min(3).optional(),
  estimatedMinutes: z.number().int().min(10).max(120).optional(),
  isWaitingTimeQueue: z.boolean().optional(),
});

export const bimbinganRoutes = new Hono<AuthenticatedEnv>()
  .use("*", requireAuth)
  .get("/", async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const data = await getBimbinganWorkspaceData(db, userId);
    return c.json(data);
  })
  .patch(
    "/chapters/:id/status",
    zValidator("json", updateChapterStatusSchema),
    async (c) => {
      const db = c.get("db");
      const userId = c.get("userId");
      const id = c.req.param("id");
      const body = c.req.valid("json");

      const [updated] = await db
        .update(chapters)
        .set({
          status: body.status,
          ...(body.completionPercent !== undefined
            ? { completionPercent: body.completionPercent }
            : body.status === "DISETUJUI"
              ? { completionPercent: 100 }
              : {}),
          submittedForReviewAt:
            body.status === "MENUNGGU_KOREKSI_DOSEN" ? new Date() : null,
          updatedAt: new Date(),
        })
        .where(and(eq(chapters.id, id), eq(chapters.userId, userId)))
        .returning();

      if (!updated) {
        return c.json({ error: "Bab tidak ditemukan." }, 404);
      }

      return c.json({
        ok: true,
        id: updated.id,
        status: updated.status,
        completionPercent: updated.completionPercent,
      });
    }
  )
  .post("/logs", zValidator("json", createLogSchema), async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const body = c.req.valid("json");
    const project = await ensureUserWorkspace(db, userId);

    const [inserted] = await db
      .insert(supervisionLogs)
      .values({
        userId,
        projectId: project.id,
        supervisorId: body.supervisorId ?? null,
        chapterId: body.chapterId ?? null,
        snapshotId: body.snapshotId ?? null,
        meetingDate: new Date(body.meetingDate),
        agendaItems: body.agendaItems,
        supervisorNotes: body.supervisorNotes,
        nextActionSummary: body.nextActionSummary ?? null,
      })
      .returning();

    if (!inserted) {
      return c.json({ error: "Gagal menyimpan log bimbingan." }, 500);
    }

    return c.json({
      log: {
        id: inserted.id,
        projectId: inserted.projectId,
        supervisorId: inserted.supervisorId,
        chapterId: inserted.chapterId,
        snapshotId: inserted.snapshotId,
        meetingDate: inserted.meetingDate.toISOString(),
        agendaItems: inserted.agendaItems,
        supervisorNotes: inserted.supervisorNotes,
        nextActionSummary: inserted.nextActionSummary,
        createdAt: inserted.createdAt.toISOString(),
      },
    });
  })
  .delete("/logs/:id", async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const id = c.req.param("id");

    await db
      .delete(supervisionLogs)
      .where(
        and(eq(supervisionLogs.id, id), eq(supervisionLogs.userId, userId))
      );

    return c.json({ ok: true, id });
  })
  .post("/tickets", zValidator("json", createTicketSchema), async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const body = c.req.valid("json");
    const project = await ensureUserWorkspace(db, userId);

    let targetLogId = body.supervisionLogId;

    if (!targetLogId) {
      const recentLog = await db
        .select()
        .from(supervisionLogs)
        .where(
          and(
            eq(supervisionLogs.userId, userId),
            eq(supervisionLogs.projectId, project.id)
          )
        )
        .orderBy(desc(supervisionLogs.meetingDate))
        .limit(1);

      if (recentLog[0]) {
        targetLogId = recentLog[0].id;
      } else {
        const [autoLog] = await db
          .insert(supervisionLogs)
          .values({
            userId,
            projectId: project.id,
            chapterId: body.chapterId,
            snapshotId: body.snapshotId ?? null,
            meetingDate: new Date(),
            agendaItems: [],
            supervisorNotes: body.sourceFeedbackLine,
            nextActionSummary: "Catatan cepat tiket revisi mandiri",
          })
          .returning();

        if (!autoLog) {
          return c.json({ error: "Gagal menyiapkan catatan induk revisi." }, 500);
        }
        targetLogId = autoLog.id;
      }
    }

    const [inserted] = await db
      .insert(revisionTickets)
      .values({
        userId,
        supervisionLogId: targetLogId,
        chapterId: body.chapterId,
        snapshotId: body.snapshotId ?? null,
        sourceFeedbackLine: body.sourceFeedbackLine,
        actionableInstruction: body.actionableInstruction,
        status: "TERBUKA",
        priorityOrder: body.priorityOrder ?? 1,
      })
      .returning();

    if (!inserted) {
      return c.json({ error: "Gagal membuat tiket revisi." }, 500);
    }

    return c.json({
      ticket: {
        id: inserted.id,
        supervisionLogId: inserted.supervisionLogId,
        chapterId: inserted.chapterId,
        snapshotId: inserted.snapshotId,
        sourceFeedbackLine: inserted.sourceFeedbackLine,
        actionableInstruction: inserted.actionableInstruction,
        status: inserted.status,
        priorityOrder: inserted.priorityOrder,
        resolvedAt: null,
        createdAt: inserted.createdAt.toISOString(),
      },
    });
  })
  .patch("/tickets/:id", zValidator("json", updateTicketSchema), async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const id = c.req.param("id");
    const body = c.req.valid("json");

    const [updated] = await db
      .update(revisionTickets)
      .set({
        ...(body.status !== undefined
          ? {
              status: body.status,
              resolvedAt: body.status === "SELESAI" ? new Date() : null,
            }
          : {}),
        ...(body.actionableInstruction !== undefined
          ? { actionableInstruction: body.actionableInstruction }
          : {}),
        ...(body.priorityOrder !== undefined
          ? { priorityOrder: body.priorityOrder }
          : {}),
        updatedAt: new Date(),
      })
      .where(
        and(eq(revisionTickets.id, id), eq(revisionTickets.userId, userId))
      )
      .returning();

    if (!updated) {
      return c.json({ error: "Tiket revisi tidak ditemukan." }, 404);
    }

    return c.json({
      ok: true,
      id: updated.id,
      status: updated.status,
    });
  })
  .delete("/tickets/:id", async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const id = c.req.param("id");

    await db
      .delete(revisionTickets)
      .where(
        and(eq(revisionTickets.id, id), eq(revisionTickets.userId, userId))
      );

    return c.json({ ok: true, id });
  })
  .post(
    "/micro-tasks",
    zValidator("json", createMicroTaskSchema),
    async (c) => {
      const db = c.get("db");
      const userId = c.get("userId");
      const body = c.req.valid("json");
      const project = await ensureUserWorkspace(db, userId);

      const [inserted] = await db
        .insert(microTasks)
        .values({
          userId,
          projectId: project.id,
          chapterId: body.chapterId ?? null,
          title: body.title,
          category: body.category,
          estimatedMinutes: body.estimatedMinutes,
          status: "ANTREAN",
          isWaitingTimeQueue: body.isWaitingTimeQueue,
        })
        .returning();

      if (!inserted) {
        return c.json({ error: "Gagal menyimpan target mikro." }, 500);
      }

      return c.json({
        task: {
          id: inserted.id,
          projectId: inserted.projectId,
          chapterId: inserted.chapterId,
          blockedByChapterId: inserted.blockedByChapterId,
          title: inserted.title,
          category: inserted.category,
          estimatedMinutes: inserted.estimatedMinutes,
          status: inserted.status,
          isWaitingTimeQueue: inserted.isWaitingTimeQueue,
          sortOrder: inserted.sortOrder,
          completedAt: null,
          createdAt: inserted.createdAt.toISOString(),
        },
      });
    }
  )
  .patch(
    "/micro-tasks/:id",
    zValidator("json", updateMicroTaskSchema),
    async (c) => {
      const db = c.get("db");
      const userId = c.get("userId");
      const id = c.req.param("id");
      const body = c.req.valid("json");

      const [updated] = await db
        .update(microTasks)
        .set({
          ...(body.status !== undefined
            ? {
                status: body.status,
                completedAt: body.status === "SELESAI" ? new Date() : null,
              }
            : {}),
          ...(body.title !== undefined ? { title: body.title } : {}),
          ...(body.estimatedMinutes !== undefined
            ? { estimatedMinutes: body.estimatedMinutes }
            : {}),
          ...(body.isWaitingTimeQueue !== undefined
            ? { isWaitingTimeQueue: body.isWaitingTimeQueue }
            : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(microTasks.id, id), eq(microTasks.userId, userId)))
        .returning();

      if (!updated) {
        return c.json({ error: "Target mikro tidak ditemukan." }, 404);
      }

      return c.json({ ok: true, id: updated.id, status: updated.status });
    }
  )
  .delete("/micro-tasks/:id", async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const id = c.req.param("id");

    await db
      .delete(microTasks)
      .where(and(eq(microTasks.id, id), eq(microTasks.userId, userId)));

    return c.json({ ok: true, id });
  });
