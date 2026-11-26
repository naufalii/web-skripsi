import { relations } from "drizzle-orm";
import { accounts, sessions, users } from "./auth";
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

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  accounts: many(accounts),
  thesisProjects: many(thesisProjects),
  chapters: many(chapters),
  supervisionLogs: many(supervisionLogs),
  revisionTickets: many(revisionTickets),
  microTasks: many(microTasks),
  writingRhythmSessions: many(writingRhythmSessions),
  operationalExpenses: many(operationalExpenses),
  ownedBuddyConnections: many(buddyConnections, {
    relationName: "buddyOwner",
  }),
  joinedBuddyConnections: many(buddyConnections, {
    relationName: "buddyPeer",
  }),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, {
    fields: [accounts.userId],
    references: [users.id],
  }),
}));

export const thesisProjectsRelations = relations(
  thesisProjects,
  ({ one, many }) => ({
    user: one(users, {
      fields: [thesisProjects.userId],
      references: [users.id],
    }),
    researchVariables: many(researchVariables),
    supervisors: many(supervisors),
    chapters: many(chapters),
    references: many(referencesLibrary),
    referenceLinks: many(referenceLinks),
    supervisionLogs: many(supervisionLogs),
    microTasks: many(microTasks),
    operationalExpenses: many(operationalExpenses),
  })
);

export const researchVariablesRelations = relations(
  researchVariables,
  ({ one }) => ({
    user: one(users, {
      fields: [researchVariables.userId],
      references: [users.id],
    }),
    project: one(thesisProjects, {
      fields: [researchVariables.projectId],
      references: [thesisProjects.id],
    }),
  })
);

export const supervisorsRelations = relations(supervisors, ({ one, many }) => ({
  user: one(users, {
    fields: [supervisors.userId],
    references: [users.id],
  }),
  project: one(thesisProjects, {
    fields: [supervisors.projectId],
    references: [thesisProjects.id],
  }),
  supervisionLogs: many(supervisionLogs),
}));

export const chaptersRelations = relations(chapters, ({ one, many }) => ({
  user: one(users, {
    fields: [chapters.userId],
    references: [users.id],
  }),
  project: one(thesisProjects, {
    fields: [chapters.projectId],
    references: [thesisProjects.id],
  }),
  snapshots: many(chapterSnapshots),
  technicalAssets: many(technicalAssets),
  references: many(referencesLibrary),
  supervisionLogs: many(supervisionLogs),
  revisionTickets: many(revisionTickets),
  microTasks: many(microTasks, { relationName: "taskChapter" }),
  blockingTasks: many(microTasks, { relationName: "blockingChapter" }),
  writingRhythmSessions: many(writingRhythmSessions),
}));

export const chapterSnapshotsRelations = relations(
  chapterSnapshots,
  ({ one, many }) => ({
    user: one(users, {
      fields: [chapterSnapshots.userId],
      references: [users.id],
    }),
    chapter: one(chapters, {
      fields: [chapterSnapshots.chapterId],
      references: [chapters.id],
    }),
    supervisionLogs: many(supervisionLogs),
    revisionTickets: many(revisionTickets),
  })
);

export const technicalAssetsRelations = relations(
  technicalAssets,
  ({ one }) => ({
    user: one(users, {
      fields: [technicalAssets.userId],
      references: [users.id],
    }),
    chapter: one(chapters, {
      fields: [technicalAssets.chapterId],
      references: [chapters.id],
    }),
  })
);

export const referencesLibraryRelations = relations(
  referencesLibrary,
  ({ one, many }) => ({
    user: one(users, {
      fields: [referencesLibrary.userId],
      references: [users.id],
    }),
    project: one(thesisProjects, {
      fields: [referencesLibrary.projectId],
      references: [thesisProjects.id],
    }),
    chapter: one(chapters, {
      fields: [referencesLibrary.chapterId],
      references: [chapters.id],
    }),
    outgoingLinks: many(referenceLinks, { relationName: "sourceReference" }),
    incomingLinks: many(referenceLinks, { relationName: "targetReference" }),
  })
);

export const referenceLinksRelations = relations(referenceLinks, ({ one }) => ({
  user: one(users, {
    fields: [referenceLinks.userId],
    references: [users.id],
  }),
  project: one(thesisProjects, {
    fields: [referenceLinks.projectId],
    references: [thesisProjects.id],
  }),
  sourceReference: one(referencesLibrary, {
    fields: [referenceLinks.sourceReferenceId],
    references: [referencesLibrary.id],
    relationName: "sourceReference",
  }),
  targetReference: one(referencesLibrary, {
    fields: [referenceLinks.targetReferenceId],
    references: [referencesLibrary.id],
    relationName: "targetReference",
  }),
}));

export const supervisionLogsRelations = relations(
  supervisionLogs,
  ({ one, many }) => ({
    user: one(users, {
      fields: [supervisionLogs.userId],
      references: [users.id],
    }),
    project: one(thesisProjects, {
      fields: [supervisionLogs.projectId],
      references: [thesisProjects.id],
    }),
    supervisor: one(supervisors, {
      fields: [supervisionLogs.supervisorId],
      references: [supervisors.id],
    }),
    chapter: one(chapters, {
      fields: [supervisionLogs.chapterId],
      references: [chapters.id],
    }),
    snapshot: one(chapterSnapshots, {
      fields: [supervisionLogs.snapshotId],
      references: [chapterSnapshots.id],
    }),
    revisionTickets: many(revisionTickets),
  })
);

export const revisionTicketsRelations = relations(
  revisionTickets,
  ({ one }) => ({
    user: one(users, {
      fields: [revisionTickets.userId],
      references: [users.id],
    }),
    supervisionLog: one(supervisionLogs, {
      fields: [revisionTickets.supervisionLogId],
      references: [supervisionLogs.id],
    }),
    chapter: one(chapters, {
      fields: [revisionTickets.chapterId],
      references: [chapters.id],
    }),
    snapshot: one(chapterSnapshots, {
      fields: [revisionTickets.snapshotId],
      references: [chapterSnapshots.id],
    }),
  })
);

export const microTasksRelations = relations(microTasks, ({ one }) => ({
  user: one(users, {
    fields: [microTasks.userId],
    references: [users.id],
  }),
  project: one(thesisProjects, {
    fields: [microTasks.projectId],
    references: [thesisProjects.id],
  }),
  chapter: one(chapters, {
    fields: [microTasks.chapterId],
    references: [chapters.id],
    relationName: "taskChapter",
  }),
  blockedByChapter: one(chapters, {
    fields: [microTasks.blockedByChapterId],
    references: [chapters.id],
    relationName: "blockingChapter",
  }),
}));

export const writingRhythmSessionsRelations = relations(
  writingRhythmSessions,
  ({ one }) => ({
    user: one(users, {
      fields: [writingRhythmSessions.userId],
      references: [users.id],
    }),
    chapter: one(chapters, {
      fields: [writingRhythmSessions.chapterId],
      references: [chapters.id],
    }),
  })
);

export const buddyConnectionsRelations = relations(
  buddyConnections,
  ({ one }) => ({
    owner: one(users, {
      fields: [buddyConnections.ownerUserId],
      references: [users.id],
      relationName: "buddyOwner",
    }),
    buddy: one(users, {
      fields: [buddyConnections.buddyUserId],
      references: [users.id],
      relationName: "buddyPeer",
    }),
  })
);

export const operationalExpensesRelations = relations(
  operationalExpenses,
  ({ one }) => ({
    user: one(users, {
      fields: [operationalExpenses.userId],
      references: [users.id],
    }),
    project: one(thesisProjects, {
      fields: [operationalExpenses.projectId],
      references: [thesisProjects.id],
    }),
  })
);
