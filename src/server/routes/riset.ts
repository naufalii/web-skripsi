import { zValidator } from "@hono/zod-validator";
import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import {
  researchVariables,
  supervisors,
  thesisProjects,
} from "@/db/schema";
import { ensureUserWorkspace } from "@/server/bootstrap";
import {
  requireAuth,
  type AuthenticatedEnv,
} from "@/server/middleware/auth";
import { getRisetWorkspaceData } from "@/server/queries";

const initialAssetSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  category: z.enum([
    "RISET_SEBELUMNYA",
    "PROYEK",
    "STUDI_KASUS_MAGANG",
    "TECH_STACK",
  ]),
  summary: z.string(),
});

const updateProjectSchema = z.object({
  validatedTitle: z.string().min(5),
  workingSubtitle: z.string().nullable().optional(),
  initialAssets: z.array(initialAssetSchema),
  problemStatements: z.array(z.string().min(1)),
  researchObjectives: z.array(z.string().min(1)),
  scopeLimitations: z.array(z.string().min(1)),
  targetDefenseDate: z.string().nullable().optional(),
});

const variableBodySchema = z.object({
  objectiveRef: z.string().min(2),
  variableName: z.string().min(2),
  role: z.enum([
    "INDEPENDEN",
    "DEPENDEN",
    "MODERASI",
    "MEDIASI",
    "KONTROL",
  ]),
  evaluationMethod: z.enum([
    "BENCHMARK_PERFORMA",
    "KOMPARASI_ALGORITMA",
    "USABILITY_TESTING_SUS",
    "STUDI_KASUS",
    "EKSPERIMEN_KONTROL",
    "SURVEI_KUANTITATIF",
  ]),
  successMetric: z.string().min(2),
  measurementTool: z.string().nullable().optional(),
  sortOrder: z.number().int().optional(),
});

const alignmentItemSchema = z.object({
  id: z.string().min(1),
  criterion: z.string().min(1),
  isAligned: z.boolean(),
  note: z.string(),
});

const supervisorBodySchema = z.object({
  fullName: z.string().min(3),
  nidnOrNip: z.string().nullable().optional(),
  roleLabel: z.string().min(2),
  researchInterests: z.array(z.string().min(1)),
  communicationStyle: z.string().min(3),
  preferredCitationStyle: z.enum(["APA_7", "IEEE"]),
  technicalPreferences: z.string().nullable().optional(),
  alignmentChecklist: z.array(alignmentItemSchema),
  fitScore: z.number().int().min(0).max(100),
  isActiveAdvisor: z.boolean(),
});

export const risetRoutes = new Hono<AuthenticatedEnv>()
  .use("*", requireAuth)
  .get("/", async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const data = await getRisetWorkspaceData(db, userId);
    return c.json(data);
  })
  .patch("/project", zValidator("json", updateProjectSchema), async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const body = c.req.valid("json");
    const project = await ensureUserWorkspace(db, userId);

    const [updated] = await db
      .update(thesisProjects)
      .set({
        validatedTitle: body.validatedTitle,
        workingSubtitle: body.workingSubtitle ?? null,
        initialAssets: body.initialAssets,
        problemStatements: body.problemStatements,
        researchObjectives: body.researchObjectives,
        scopeLimitations: body.scopeLimitations,
        targetDefenseDate: body.targetDefenseDate
          ? new Date(body.targetDefenseDate)
          : null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(thesisProjects.id, project.id),
          eq(thesisProjects.userId, userId)
        )
      )
      .returning();

    return c.json({ ok: true, projectId: updated?.id ?? project.id });
  })
  .post("/variables", zValidator("json", variableBodySchema), async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const body = c.req.valid("json");
    const project = await ensureUserWorkspace(db, userId);

    const [inserted] = await db
      .insert(researchVariables)
      .values({
        userId,
        projectId: project.id,
        objectiveRef: body.objectiveRef,
        variableName: body.variableName,
        role: body.role,
        evaluationMethod: body.evaluationMethod,
        successMetric: body.successMetric,
        measurementTool: body.measurementTool ?? null,
        sortOrder: body.sortOrder ?? 0,
      })
      .returning();

    if (!inserted) {
      return c.json({ error: "Gagal menyimpan variabel penelitian." }, 500);
    }

    return c.json({
      variable: {
        id: inserted.id,
        projectId: inserted.projectId,
        objectiveRef: inserted.objectiveRef,
        variableName: inserted.variableName,
        role: inserted.role,
        evaluationMethod: inserted.evaluationMethod,
        successMetric: inserted.successMetric,
        measurementTool: inserted.measurementTool,
        sortOrder: inserted.sortOrder,
      },
    });
  })
  .patch(
    "/variables/:id",
    zValidator("json", variableBodySchema.partial()),
    async (c) => {
      const db = c.get("db");
      const userId = c.get("userId");
      const id = c.req.param("id");
      const body = c.req.valid("json");

      const [updated] = await db
        .update(researchVariables)
        .set({
          ...body,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(researchVariables.id, id),
            eq(researchVariables.userId, userId)
          )
        )
        .returning();

      if (!updated) {
        return c.json({ error: "Variabel penelitian tidak ditemukan." }, 404);
      }

      return c.json({ ok: true, id: updated.id });
    }
  )
  .delete("/variables/:id", async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const id = c.req.param("id");

    await db
      .delete(researchVariables)
      .where(
        and(eq(researchVariables.id, id), eq(researchVariables.userId, userId))
      );

    return c.json({ ok: true, id });
  })
  .post("/supervisors", zValidator("json", supervisorBodySchema), async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const body = c.req.valid("json");
    const project = await ensureUserWorkspace(db, userId);

    const [inserted] = await db
      .insert(supervisors)
      .values({
        userId,
        projectId: project.id,
        fullName: body.fullName,
        nidnOrNip: body.nidnOrNip ?? null,
        roleLabel: body.roleLabel,
        researchInterests: body.researchInterests,
        communicationStyle: body.communicationStyle,
        preferredCitationStyle: body.preferredCitationStyle,
        technicalPreferences: body.technicalPreferences ?? null,
        alignmentChecklist: body.alignmentChecklist,
        fitScore: body.fitScore,
        isActiveAdvisor: body.isActiveAdvisor,
      })
      .returning();

    if (!inserted) {
      return c.json({ error: "Gagal menyimpan profil pembimbing." }, 500);
    }

    return c.json({
      supervisor: {
        id: inserted.id,
        projectId: inserted.projectId,
        fullName: inserted.fullName,
        nidnOrNip: inserted.nidnOrNip,
        roleLabel: inserted.roleLabel,
        researchInterests: inserted.researchInterests,
        communicationStyle: inserted.communicationStyle,
        preferredCitationStyle: inserted.preferredCitationStyle,
        technicalPreferences: inserted.technicalPreferences,
        alignmentChecklist: inserted.alignmentChecklist,
        fitScore: inserted.fitScore,
        isActiveAdvisor: inserted.isActiveAdvisor,
      },
    });
  })
  .patch(
    "/supervisors/:id",
    zValidator("json", supervisorBodySchema.partial()),
    async (c) => {
      const db = c.get("db");
      const userId = c.get("userId");
      const id = c.req.param("id");
      const body = c.req.valid("json");

      const [updated] = await db
        .update(supervisors)
        .set({
          ...body,
          updatedAt: new Date(),
        })
        .where(and(eq(supervisors.id, id), eq(supervisors.userId, userId)))
        .returning();

      if (!updated) {
        return c.json({ error: "Profil pembimbing tidak ditemukan." }, 404);
      }

      return c.json({ ok: true, id: updated.id });
    }
  )
  .delete("/supervisors/:id", async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const id = c.req.param("id");

    await db
      .delete(supervisors)
      .where(and(eq(supervisors.id, id), eq(supervisors.userId, userId)));

    return c.json({ ok: true, id });
  });
