export * from "./enums";
export * from "./auth";
export * from "./riset";
export * from "./naskah-pustaka";
export * from "./bimbingan";
export * from "./ritme";
export * from "./relations";

import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { accounts, sessions, users, verifications } from "./auth";
import { microTasks, revisionTickets, supervisionLogs } from "./bimbingan";
import {
  chapterSnapshots,
  chapters,
  referenceLinks,
  referencesLibrary,
  technicalAssets,
} from "./naskah-pustaka";
import { researchVariables, supervisors, thesisProjects } from "./riset";
import {
  buddyConnections,
  operationalExpenses,
  writingRhythmSessions,
} from "./ritme";

export type UserRow = InferSelectModel<typeof users>;
export type NewUserRow = InferInsertModel<typeof users>;
export type SessionRow = InferSelectModel<typeof sessions>;
export type AccountRow = InferSelectModel<typeof accounts>;
export type VerificationRow = InferSelectModel<typeof verifications>;

export type ThesisProjectRow = InferSelectModel<typeof thesisProjects>;
export type NewThesisProjectRow = InferInsertModel<typeof thesisProjects>;
export type ResearchVariableRow = InferSelectModel<typeof researchVariables>;
export type NewResearchVariableRow = InferInsertModel<typeof researchVariables>;
export type SupervisorRow = InferSelectModel<typeof supervisors>;
export type NewSupervisorRow = InferInsertModel<typeof supervisors>;

export type ChapterRow = InferSelectModel<typeof chapters>;
export type NewChapterRow = InferInsertModel<typeof chapters>;
export type ChapterSnapshotRow = InferSelectModel<typeof chapterSnapshots>;
export type NewChapterSnapshotRow = InferInsertModel<typeof chapterSnapshots>;
export type TechnicalAssetRow = InferSelectModel<typeof technicalAssets>;
export type NewTechnicalAssetRow = InferInsertModel<typeof technicalAssets>;
export type ReferenceLibraryRow = InferSelectModel<typeof referencesLibrary>;
export type NewReferenceLibraryRow = InferInsertModel<typeof referencesLibrary>;
export type ReferenceLinkRow = InferSelectModel<typeof referenceLinks>;
export type NewReferenceLinkRow = InferInsertModel<typeof referenceLinks>;

export type SupervisionLogRow = InferSelectModel<typeof supervisionLogs>;
export type NewSupervisionLogRow = InferInsertModel<typeof supervisionLogs>;
export type RevisionTicketRow = InferSelectModel<typeof revisionTickets>;
export type NewRevisionTicketRow = InferInsertModel<typeof revisionTickets>;
export type MicroTaskRow = InferSelectModel<typeof microTasks>;
export type NewMicroTaskRow = InferInsertModel<typeof microTasks>;

export type WritingRhythmSessionRow = InferSelectModel<
  typeof writingRhythmSessions
>;
export type NewWritingRhythmSessionRow = InferInsertModel<
  typeof writingRhythmSessions
>;
export type BuddyConnectionRow = InferSelectModel<typeof buddyConnections>;
export type NewBuddyConnectionRow = InferInsertModel<typeof buddyConnections>;
export type OperationalExpenseRow = InferSelectModel<
  typeof operationalExpenses
>;
export type NewOperationalExpenseRow = InferInsertModel<
  typeof operationalExpenses
>;
