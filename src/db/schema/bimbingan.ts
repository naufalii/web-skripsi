import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import {
  microTaskCategoryEnum,
  microTaskStatusEnum,
  revisionTicketStatusEnum,
} from "./enums";
import { chapters, chapterSnapshots } from "./naskah-pustaka";
import { supervisors, thesisProjects } from "./riset";

export interface SupervisionAgendaItem {
  id: string;
  blocker: string;
  proposedSolution: string;
  linkedVersionLabel?: string;
}

export const supervisionLogs = pgTable(
  "supervision_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => thesisProjects.id, { onDelete: "cascade" }),
    supervisorId: uuid("supervisor_id").references(() => supervisors.id, {
      onDelete: "set null",
    }),
    chapterId: uuid("chapter_id").references(() => chapters.id, {
      onDelete: "set null",
    }),
    snapshotId: uuid("snapshot_id").references(() => chapterSnapshots.id, {
      onDelete: "set null",
    }),
    meetingDate: timestamp("meeting_date", { withTimezone: true }).notNull(),
    agendaItems: jsonb("agenda_items")
      .$type<SupervisionAgendaItem[]>()
      .notNull()
      .default([]),
    supervisorNotes: text("supervisor_notes").notNull(),
    nextActionSummary: text("next_action_summary"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("supervision_logs_user_chapter_created_idx").on(
      table.userId,
      table.chapterId,
      table.createdAt
    ),
  ]
);

export const revisionTickets = pgTable(
  "revision_tickets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    supervisionLogId: uuid("supervision_log_id")
      .notNull()
      .references(() => supervisionLogs.id, { onDelete: "cascade" }),
    chapterId: uuid("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    snapshotId: uuid("snapshot_id").references(() => chapterSnapshots.id, {
      onDelete: "set null",
    }),
    sourceFeedbackLine: text("source_feedback_line").notNull(),
    actionableInstruction: text("actionable_instruction").notNull(),
    status: revisionTicketStatusEnum("status").notNull().default("TERBUKA"),
    priorityOrder: integer("priority_order").notNull().default(0),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("revision_tickets_user_chapter_status_created_idx").on(
      table.userId,
      table.chapterId,
      table.status,
      table.createdAt
    ),
    index("revision_tickets_chapter_status_idx").on(
      table.chapterId,
      table.status
    ),
  ]
);

export const microTasks = pgTable(
  "micro_tasks",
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
    blockedByChapterId: uuid("blocked_by_chapter_id").references(
      () => chapters.id,
      { onDelete: "set null" }
    ),
    title: text("title").notNull(),
    category: microTaskCategoryEnum("category").notNull().default("PENULISAN"),
    estimatedMinutes: integer("estimated_minutes").notNull().default(25),
    status: microTaskStatusEnum("status").notNull().default("ANTREAN"),
    isWaitingTimeQueue: boolean("is_waiting_time_queue")
      .notNull()
      .default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("micro_tasks_user_chapter_status_created_idx").on(
      table.userId,
      table.chapterId,
      table.status,
      table.createdAt
    ),
    index("micro_tasks_waiting_queue_idx").on(
      table.userId,
      table.isWaitingTimeQueue,
      table.status,
      table.sortOrder
    ),
  ]
);
