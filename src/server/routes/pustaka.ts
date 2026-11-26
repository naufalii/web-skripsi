import { zValidator } from "@hono/zod-validator";
import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { referenceLinks, referencesLibrary } from "@/db/schema";
import {
  generateCitationKey,
  parseBibtexEntries,
  parseRisEntries,
} from "@/lib/citations";
import { ensureUserWorkspace } from "@/server/bootstrap";
import {
  requireAuth,
  type AuthenticatedEnv,
} from "@/server/middleware/auth";
import { getPustakaWorkspaceData } from "@/server/queries";

const resolveDoiSchema = z.object({
  doi: z.string().min(4),
});

const referenceBodySchema = z.object({
  chapterId: z.string().uuid().nullable().optional(),
  doi: z.string().nullable().optional(),
  citationKey: z.string().min(2).optional(),
  title: z.string().min(3),
  authors: z.array(z.string().min(1)).min(1),
  publicationYear: z.number().int().min(1900).max(2100),
  venueName: z.string().min(2),
  volume: z.string().nullable().optional(),
  issue: z.string().nullable().optional(),
  pages: z.string().nullable().optional(),
  publisher: z.string().nullable().optional(),
  url: z.string().nullable().optional(),
  methodology: z.string().nullable().optional(),
  keyFindings: z.string().nullable().optional(),
  researchGap: z.string().nullable().optional(),
  readStatus: z
    .enum(["BELUM_DIBACA", "SEDANG_DIBACA", "SELESAI_DISINTESIS"])
    .optional(),
});

const importBatchSchema = z.object({
  format: z.enum(["BIBTEX", "RIS"]),
  rawText: z.string().min(10),
  chapterId: z.string().uuid().nullable().optional(),
});

const createLinkSchema = z.object({
  sourceReferenceId: z.string().uuid(),
  targetReferenceId: z.string().uuid(),
  relationType: z.enum([
    "METODE_SERUPA",
    "TOPIK_SERUPA",
    "KONTRADIKSI",
    "MEMPERLUAS",
    "BENCHMARK_DASAR",
  ]),
  sharedTopicOrMethod: z.string().min(2),
  gapSynthesisNote: z.string().nullable().optional(),
});

interface CrossrefAuthor {
  given?: string;
  family?: string;
  name?: string;
}

interface CrossrefMessage {
  DOI?: string;
  title?: string[];
  author?: CrossrefAuthor[];
  "container-title"?: string[];
  volume?: string;
  issue?: string;
  page?: string;
  publisher?: string;
  URL?: string;
  published?: { "date-parts"?: number[][] };
  "published-print"?: { "date-parts"?: number[][] };
  "published-online"?: { "date-parts"?: number[][] };
  issued?: { "date-parts"?: number[][] };
}

export const pustakaRoutes = new Hono<AuthenticatedEnv>()
  .use("*", requireAuth)
  .get("/", async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const data = await getPustakaWorkspaceData(db, userId);
    return c.json(data);
  })
  .post("/resolve-doi", zValidator("json", resolveDoiSchema), async (c) => {
    const { doi } = c.req.valid("json");
    const cleanedDoi = doi
      .trim()
      .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
      .replace(/^doi:\s*/i, "");

    if (!cleanedDoi.startsWith("10.")) {
      return c.json(
        {
          error:
            "Format DOI tidak valid. Kode DOI harus diawali angka seperti 10.1109/...",
        },
        400
      );
    }

    try {
      const response = await fetch(
        `https://api.crossref.org/works/${encodeURIComponent(cleanedDoi)}`,
        {
          headers: {
            Accept: "application/json",
            "User-Agent":
              "SKRIPSI.OS/1.0 (Ruang Kerja Skripsi Indonesia; mailto:akademik@skripsi-os.id)",
          },
          signal: AbortSignal.timeout(10_000),
        }
      );

      if (response.status === 404) {
        return c.json(
          {
            error:
              "DOI tidak ditemukan pada registri Crossref. Periksa kembali penulisan kode DOI Anda.",
          },
          404
        );
      }

      if (!response.ok) {
        return c.json(
          {
            error: `Layanan Crossref mengembalikan status ${response.status}. Silakan coba lagi atau isi manual.`,
          },
          502
        );
      }

      const payload = (await response.json()) as { message?: CrossrefMessage };
      const msg = payload.message;
      if (!msg) {
        return c.json(
          { error: "Respons metadata Crossref kosong untuk DOI tersebut." },
          502
        );
      }

      const title = (msg.title?.[0] ?? "Judul Tanpa Nama")
        .replace(/<[^>]+>/g, "")
        .trim();

      const authors =
        msg.author && msg.author.length > 0
          ? msg.author.map((a) => {
              if (a.family && a.given) return `${a.family}, ${a.given}`;
              return a.family ?? a.name ?? "Anonim";
            })
          : ["Anonim"];

      const yearCandidate =
        msg["published-print"]?.["date-parts"]?.[0]?.[0] ??
        msg["published-online"]?.["date-parts"]?.[0]?.[0] ??
        msg.published?.["date-parts"]?.[0]?.[0] ??
        msg.issued?.["date-parts"]?.[0]?.[0] ??
        new Date().getFullYear();

      const venueName =
        msg["container-title"]?.[0] ?? msg.publisher ?? "Publikasi Ilmiah";

      return c.json({
        resolved: {
          doi: msg.DOI ?? cleanedDoi,
          citationKey: generateCitationKey(authors, yearCandidate, title),
          title,
          authors,
          publicationYear: yearCandidate,
          venueName,
          volume: msg.volume ?? null,
          issue: msg.issue ?? null,
          pages: msg.page ?? null,
          publisher: msg.publisher ?? null,
          url: msg.URL ?? `https://doi.org/${cleanedDoi}`,
        },
      });
    } catch {
      return c.json(
        {
          error:
            "Waktu tunggu ke Crossref habis atau jaringan sedang terputus. Anda tetap dapat mengisi referensi secara manual.",
        },
        504
      );
    }
  })
  .post("/references", zValidator("json", referenceBodySchema), async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const body = c.req.valid("json");
    const project = await ensureUserWorkspace(db, userId);

    const citationKey =
      body.citationKey?.trim() ||
      generateCitationKey(body.authors, body.publicationYear, body.title);

    const [inserted] = await db
      .insert(referencesLibrary)
      .values({
        userId,
        projectId: project.id,
        chapterId: body.chapterId ?? null,
        doi: body.doi?.trim() || null,
        citationKey,
        title: body.title.trim(),
        authors: body.authors,
        publicationYear: body.publicationYear,
        venueName: body.venueName.trim(),
        volume: body.volume?.trim() || null,
        issue: body.issue?.trim() || null,
        pages: body.pages?.trim() || null,
        publisher: body.publisher?.trim() || null,
        url: body.url?.trim() || null,
        methodology: body.methodology?.trim() || null,
        keyFindings: body.keyFindings?.trim() || null,
        researchGap: body.researchGap?.trim() || null,
        readStatus: body.readStatus ?? "BELUM_DIBACA",
      })
      .returning();

    if (!inserted) {
      return c.json({ error: "Gagal menyimpan referensi pustaka." }, 500);
    }

    return c.json({
      reference: {
        id: inserted.id,
        projectId: inserted.projectId,
        chapterId: inserted.chapterId,
        doi: inserted.doi,
        citationKey: inserted.citationKey,
        title: inserted.title,
        authors: inserted.authors,
        publicationYear: inserted.publicationYear,
        venueName: inserted.venueName,
        volume: inserted.volume,
        issue: inserted.issue,
        pages: inserted.pages,
        publisher: inserted.publisher,
        url: inserted.url,
        pdfAttachmentMeta: inserted.pdfAttachmentMeta ?? null,
        methodology: inserted.methodology,
        keyFindings: inserted.keyFindings,
        researchGap: inserted.researchGap,
        readStatus: inserted.readStatus,
        createdAt: inserted.createdAt.toISOString(),
        updatedAt: inserted.updatedAt.toISOString(),
      },
    });
  })
  .patch(
    "/references/:id",
    zValidator("json", referenceBodySchema.partial()),
    async (c) => {
      const db = c.get("db");
      const userId = c.get("userId");
      const id = c.req.param("id");
      const body = c.req.valid("json");

      const [updated] = await db
        .update(referencesLibrary)
        .set({
          ...body,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(referencesLibrary.id, id),
            eq(referencesLibrary.userId, userId)
          )
        )
        .returning();

      if (!updated) {
        return c.json({ error: "Referensi tidak ditemukan." }, 404);
      }

      return c.json({ ok: true, id: updated.id });
    }
  )
  .delete("/references/:id", async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const id = c.req.param("id");

    await db
      .delete(referencesLibrary)
      .where(
        and(eq(referencesLibrary.id, id), eq(referencesLibrary.userId, userId))
      );

    return c.json({ ok: true, id });
  })
  .post("/import", zValidator("json", importBatchSchema), async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const body = c.req.valid("json");
    const project = await ensureUserWorkspace(db, userId);

    const parsed =
      body.format === "BIBTEX"
        ? parseBibtexEntries(body.rawText)
        : parseRisEntries(body.rawText);

    if (parsed.length === 0) {
      return c.json(
        {
          error: `Tidak ditemukan entri ${body.format} yang valid dari teks masukan.`,
        },
        400
      );
    }

    const inserted = await db
      .insert(referencesLibrary)
      .values(
        parsed.map((entry) => ({
          userId,
          projectId: project.id,
          chapterId: body.chapterId ?? null,
          doi: entry.doi,
          citationKey: entry.citationKey,
          title: entry.title,
          authors: entry.authors,
          publicationYear: entry.publicationYear,
          venueName: entry.venueName,
          volume: entry.volume,
          issue: entry.issue,
          pages: entry.pages,
          publisher: entry.publisher,
          url: entry.url,
          rawBibtex: entry.rawBibtex,
          rawRis: entry.rawRis,
          readStatus: "BELUM_DIBACA" as const,
        }))
      )
      .returning();

    return c.json({
      ok: true,
      importedCount: inserted.length,
    });
  })
  .post("/links", zValidator("json", createLinkSchema), async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const body = c.req.valid("json");
    const project = await ensureUserWorkspace(db, userId);

    if (body.sourceReferenceId === body.targetReferenceId) {
      return c.json(
        { error: "Pilih dua referensi yang berbeda untuk ditautkan." },
        400
      );
    }

    const [inserted] = await db
      .insert(referenceLinks)
      .values({
        userId,
        projectId: project.id,
        sourceReferenceId: body.sourceReferenceId,
        targetReferenceId: body.targetReferenceId,
        relationType: body.relationType,
        sharedTopicOrMethod: body.sharedTopicOrMethod.trim(),
        gapSynthesisNote: body.gapSynthesisNote?.trim() || null,
      })
      .returning();

    if (!inserted) {
      return c.json({ error: "Gagal menautkan kedua referensi." }, 500);
    }

    return c.json({
      link: {
        id: inserted.id,
        projectId: inserted.projectId,
        sourceReferenceId: inserted.sourceReferenceId,
        targetReferenceId: inserted.targetReferenceId,
        relationType: inserted.relationType,
        sharedTopicOrMethod: inserted.sharedTopicOrMethod,
        gapSynthesisNote: inserted.gapSynthesisNote,
        createdAt: inserted.createdAt.toISOString(),
      },
    });
  })
  .delete("/links/:id", async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const id = c.req.param("id");

    await db
      .delete(referenceLinks)
      .where(
        and(eq(referenceLinks.id, id), eq(referenceLinks.userId, userId))
      );

    return c.json({ ok: true, id });
  });
