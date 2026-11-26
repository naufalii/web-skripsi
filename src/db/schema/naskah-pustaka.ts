import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import {
  chapterCodeEnum,
  chapterLifecycleStatusEnum,
  referenceReadStatusEnum,
  referenceRelationTypeEnum,
  technicalAssetTypeEnum,
} from "./enums";
import { thesisProjects } from "./riset";

export interface PdfAttachmentMeta {
  fileName: string;
  fileSizeBytes: number;
  pageCount: number;
  storageKey?: string;
}

export const chapters = pgTable(
  "chapters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => thesisProjects.id, { onDelete: "cascade" }),
    code: chapterCodeEnum("code").notNull(),
    title: text("title").notNull(),
    status: chapterLifecycleStatusEnum("status").notNull().default("DRAF"),
    contentMarkdown: text("content_markdown").notNull().default(""),
    contentJson: jsonb("content_json").$type<Record<string, unknown> | null>(),
    wordCount: integer("word_count").notNull().default(0),
    targetWordCount: integer("target_word_count").notNull().default(2000),
    completionPercent: integer("completion_percent").notNull().default(0),
    currentVersionLabel: text("current_version_label")
      .notNull()
      .default("v2026.11.26-awal"),
    submittedForReviewAt: timestamp("submitted_for_review_at", {
      withTimezone: true,
    }),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("chapters_project_code_uidx").on(table.projectId, table.code),
    index("chapters_user_status_created_idx").on(
      table.userId,
      table.status,
      table.createdAt
    ),
  ]
);

export const chapterSnapshots = pgTable(
  "chapter_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    chapterId: uuid("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    versionLabel: text("version_label").notNull(),
    summaryNote: text("summary_note").notNull().default("Snapshot manual"),
    contentMarkdown: text("content_markdown").notNull(),
    wordCount: integer("word_count").notNull().default(0),
    wordDelta: integer("word_delta").notNull().default(0),
    isAutomatic: boolean("is_automatic").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("chapter_snapshots_chapter_user_created_idx").on(
      table.chapterId,
      table.userId,
      table.createdAt
    ),
  ]
);

export const technicalAssets = pgTable(
  "technical_assets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    chapterId: uuid("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    assetType: technicalAssetTypeEnum("asset_type").notNull(),
    label: text("label").notNull(),
    resourceUrl: text("resource_url").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("technical_assets_user_chapter_created_idx").on(
      table.userId,
      table.chapterId,
      table.createdAt
    ),
  ]
);

export const referencesLibrary = pgTable(
  "references_library",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => thesisProjects.id, { onDelete: "cascade" }),
    chapterId: uuid("chapter_id").references(() => chapters.id, {
      onDelete: "set null",
    }),
    doi: text("doi"),
    citationKey: text("citation_key").notNull(),
    title: text("title").notNull(),
    authors: jsonb("authors").$type<string[]>().notNull().default([]),
    publicationYear: integer("publication_year").notNull(),
    venueName: text("venue_name").notNull(),
    volume: text("volume"),
    issue: text("issue"),
    pages: text("pages"),
    publisher: text("publisher"),
    url: text("url"),
    pdfAttachmentMeta: jsonb("pdf_attachment_meta").$type<PdfAttachmentMeta | null>(),
    methodology: text("methodology"),
    keyFindings: text("key_findings"),
    researchGap: text("research_gap"),
    readStatus: referenceReadStatusEnum("read_status")
      .notNull()
      .default("BELUM_DIBACA"),
    rawBibtex: text("raw_bibtex"),
    rawRis: text("raw_ris"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("references_user_status_created_idx").on(
      table.userId,
      table.readStatus,
      table.createdAt
    ),
    index("references_user_chapter_year_idx").on(
      table.userId,
      table.chapterId,
      table.publicationYear
    ),
    index("references_project_doi_idx").on(table.projectId, table.doi),
  ]
);

export const referenceLinks = pgTable(
  "reference_links",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => thesisProjects.id, { onDelete: "cascade" }),
    sourceReferenceId: uuid("source_reference_id")
      .notNull()
      .references(() => referencesLibrary.id, { onDelete: "cascade" }),
    targetReferenceId: uuid("target_reference_id")
      .notNull()
      .references(() => referencesLibrary.id, { onDelete: "cascade" }),
    relationType: referenceRelationTypeEnum("relation_type").notNull(),
    sharedTopicOrMethod: text("shared_topic_or_method").notNull(),
    gapSynthesisNote: text("gap_synthesis_note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("reference_links_project_pair_idx").on(
      table.projectId,
      table.sourceReferenceId,
      table.targetReferenceId
    ),
  ]
);
