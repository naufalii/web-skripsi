import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { budgetCategoryEnum } from "./enums";
import { chapters } from "./naskah-pustaka";
import { thesisProjects } from "./riset";

export const writingRhythmSessions = pgTable(
  "writing_rhythm_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    chapterId: uuid("chapter_id").references(() => chapters.id, {
      onDelete: "set null",
    }),
    wordsWritten: integer("words_written").notNull().default(0),
    dailyGoalTarget: integer("daily_goal_target").notNull().default(350),
    goalUnlocked: boolean("goal_unlocked").notNull().default(false),
    manualOverrideUsed: boolean("manual_override_used")
      .notNull()
      .default(false),
    focusMinutes: integer("focus_minutes").notNull().default(25),
    pomodoroCycles: integer("pomodoro_cycles").notNull().default(1),
    moodCheckIn: text("mood_check_in"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("writing_rhythm_user_chapter_created_idx").on(
      table.userId,
      table.chapterId,
      table.createdAt
    ),
  ]
);

export const buddyConnections = pgTable(
  "buddy_connections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerUserId: text("owner_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    buddyUserId: text("buddy_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    buddyDisplayName: text("buddy_display_name"),
    inviteCode: text("invite_code").notNull(),
    weeklyStreakCount: integer("weekly_streak_count").notNull().default(0),
    lastCheckInAt: timestamp("last_check_in_at", { withTimezone: true }),
    lastStatusMessage: text("last_status_message"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("buddy_connections_invite_code_uidx").on(table.inviteCode),
    index("buddy_connections_owner_active_created_idx").on(
      table.ownerUserId,
      table.isActive,
      table.createdAt
    ),
  ]
);

export const operationalExpenses = pgTable(
  "operational_expenses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => thesisProjects.id, { onDelete: "cascade" }),
    category: budgetCategoryEnum("category").notNull(),
    itemDescription: text("item_description").notNull(),
    amountIdr: integer("amount_idr").notNull(),
    vendorOrNotes: text("vendor_or_notes"),
    spentAt: timestamp("spent_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("operational_expenses_user_category_created_idx").on(
      table.userId,
      table.category,
      table.createdAt
    ),
  ]
);
