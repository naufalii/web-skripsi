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
  citationStyleEnum,
  evaluationMethodEnum,
  headingNumberingStyleEnum,
  variableRoleEnum,
} from "./enums";

export interface InitialResearchAsset {
  id: string;
  label: string;
  category: "RISET_SEBELUMNYA" | "PROYEK" | "STUDI_KASUS_MAGANG" | "TECH_STACK";
  summary: string;
}

export interface CampusTemplateConfig {
  fontFamily: "Times New Roman" | "Arial";
  fontSizePt: number;
  lineSpacing: 1.5 | 2.0;
  marginTopCm: number;
  marginLeftCm: number;
  marginBottomCm: number;
  marginRightCm: number;
  headingStyle: "ROMAWI_DESIMAL" | "ANGKA_BERTINGKAT";
  autoCaptionPrefixFigure: string;
  autoCaptionPrefixTable: string;
  pageNumberPosition: "BAWAH_TENGAH" | "KANAN_ATAS_BAB_LANJUTAN";
}

export interface SupervisorAlignmentItem {
  id: string;
  criterion: string;
  isAligned: boolean;
  note: string;
}

export const DEFAULT_CAMPUS_TEMPLATE: CampusTemplateConfig = {
  fontFamily: "Times New Roman",
  fontSizePt: 12,
  lineSpacing: 1.5,
  marginTopCm: 4,
  marginLeftCm: 4,
  marginBottomCm: 3,
  marginRightCm: 3,
  headingStyle: "ROMAWI_DESIMAL",
  autoCaptionPrefixFigure: "Gambar",
  autoCaptionPrefixTable: "Tabel",
  pageNumberPosition: "KANAN_ATAS_BAB_LANJUTAN",
};

export const thesisProjects = pgTable(
  "thesis_projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    validatedTitle: text("validated_title").notNull(),
    workingSubtitle: text("working_subtitle"),
    initialAssets: jsonb("initial_assets")
      .$type<InitialResearchAsset[]>()
      .notNull()
      .default([]),
    problemStatements: jsonb("problem_statements")
      .$type<string[]>()
      .notNull()
      .default([]),
    researchObjectives: jsonb("research_objectives")
      .$type<string[]>()
      .notNull()
      .default([]),
    scopeLimitations: jsonb("scope_limitations")
      .$type<string[]>()
      .notNull()
      .default([]),
    campusTemplateConfig: jsonb("campus_template_config")
      .$type<CampusTemplateConfig>()
      .notNull()
      .default(DEFAULT_CAMPUS_TEMPLATE),
    headingNumberingStyle: headingNumberingStyleEnum("heading_numbering_style")
      .notNull()
      .default("ROMAWI_DESIMAL"),
    dailyWordGoal: integer("daily_word_goal").notNull().default(350),
    totalBudgetCapIdr: integer("total_budget_cap_idr").notNull().default(2500000),
    targetDefenseDate: timestamp("target_defense_date", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("thesis_projects_user_created_idx").on(table.userId, table.createdAt),
  ]
);

export const researchVariables = pgTable(
  "research_variables",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => thesisProjects.id, { onDelete: "cascade" }),
    objectiveRef: text("objective_ref").notNull(),
    variableName: text("variable_name").notNull(),
    role: variableRoleEnum("role").notNull(),
    evaluationMethod: evaluationMethodEnum("evaluation_method").notNull(),
    successMetric: text("success_metric").notNull(),
    measurementTool: text("measurement_tool"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("research_variables_user_project_created_idx").on(
      table.userId,
      table.projectId,
      table.createdAt
    ),
  ]
);

export const supervisors = pgTable(
  "supervisors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => thesisProjects.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    nidnOrNip: text("nidn_or_nip"),
    roleLabel: text("role_label").notNull().default("Pembimbing 1"),
    researchInterests: jsonb("research_interests")
      .$type<string[]>()
      .notNull()
      .default([]),
    communicationStyle: text("communication_style").notNull(),
    preferredCitationStyle: citationStyleEnum("preferred_citation_style")
      .notNull()
      .default("IEEE"),
    technicalPreferences: text("technical_preferences"),
    alignmentChecklist: jsonb("alignment_checklist")
      .$type<SupervisorAlignmentItem[]>()
      .notNull()
      .default([]),
    fitScore: integer("fit_score").notNull().default(80),
    isActiveAdvisor: boolean("is_active_advisor").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("supervisors_user_active_created_idx").on(
      table.userId,
      table.isActiveAdvisor,
      table.createdAt
    ),
  ]
);
