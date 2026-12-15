import { relations, sql } from "drizzle-orm";
import { integer, sqliteTable, text, index } from "drizzle-orm/sqlite-core";
import { users } from "./auth";
import { milestones, projectVersions, projects } from "./projects";
import { workflowStages } from "./workhub2";

export const demandTypeValues = ["BUG", "MELHORIA", "IMPLEMENTACAO", "TAREFA"] as const;
export const demandPriorityValues = ["BAIXA", "MEDIA", "ALTA", "CRITICA", "URGENTE"] as const;
export const demandStatusValues = ["BACKLOG", "A_FAZER", "EM_ANDAMENTO", "EM_REVISAO", "CONCLUIDA", "CANCELADA"] as const;
export const bugSeverityValues = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

export type DemandType = (typeof demandTypeValues)[number];
export type DemandPriority = (typeof demandPriorityValues)[number];
export type DemandStatus = (typeof demandStatusValues)[number];

export const demands = sqliteTable("demands", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  type: text("type", { enum: demandTypeValues }).notNull(),
  projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
  priority: text("priority", { enum: demandPriorityValues }).notNull().default("MEDIA"),
  status: text("status", { enum: demandStatusValues }).notNull().default("BACKLOG"),
  dueDate: integer("due_date", { mode: "timestamp_ms" }),
  acceptanceCriteria: text("acceptance_criteria"),
  technicalNotes: text("technical_notes"),
  severity: text("severity", { enum: bugSeverityValues }),
  versionId: text("version_id").references(() => projectVersions.id, { onDelete: "set null" }),
  resolvedAt: integer("resolved_at", { mode: "timestamp_ms" }),
  reopenedCount: integer("reopened_count").notNull().default(0),
  resolutionNotes: text("resolution_notes"),
  completedAt: integer("completed_at", { mode: "timestamp_ms" }),
  createdById: text("created_by_id").references(() => users.id, { onDelete: "set null" }),
  assigneeId: text("assignee_id").references(() => users.id, { onDelete: "set null" }),
  milestoneId: text("milestone_id").references(() => milestones.id, { onDelete: "set null" }),
  workflowStageId: text("workflow_stage_id").references(() => workflowStages.id, { onDelete: "set null" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("demands_project_idx").on(t.projectId),
  index("demands_assignee_idx").on(t.assigneeId),
  index("demands_milestone_idx").on(t.milestoneId),
  index("demands_status_idx").on(t.status),
  index("demands_priority_idx").on(t.priority),
  index("demands_type_idx").on(t.type),
  index("demands_due_date_idx").on(t.dueDate),
  index("demands_workflow_stage_idx").on(t.workflowStageId),
]);

export const demandChecklists = sqliteTable("demand_checklists", {
  id: text("id").primaryKey(),
  demandId: text("demand_id").notNull().references(() => demands.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  done: integer("done", { mode: "boolean" }).notNull().default(false),
  position: integer("position").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [index("demand_checklists_demand_idx").on(t.demandId)]);

export const demandHistory = sqliteTable("demand_history", {
  id: text("id").primaryKey(),
  demandId: text("demand_id").notNull().references(() => demands.id, { onDelete: "cascade" }),
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  field: text("field"),
  oldValue: text("old_value"),
  newValue: text("new_value"),
  metadata: text("metadata", { mode: "json" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [index("demand_history_demand_idx").on(t.demandId)]);

export const demandsRelations = relations(demands, ({ one, many }) => ({
  project: one(projects, { fields: [demands.projectId], references: [projects.id] }),
  createdBy: one(users, { fields: [demands.createdById], references: [users.id] }),
  assignee: one(users, { fields: [demands.assigneeId], references: [users.id] }),
  milestone: one(milestones, { fields: [demands.milestoneId], references: [milestones.id] }),
  checklists: many(demandChecklists),
  history: many(demandHistory),
}));

export const demandChecklistsRelations = relations(demandChecklists, ({ one }) => ({
  demand: one(demands, { fields: [demandChecklists.demandId], references: [demands.id] }),
}));

export const demandHistoryRelations = relations(demandHistory, ({ one }) => ({
  demand: one(demands, { fields: [demandHistory.demandId], references: [demands.id] }),
  user: one(users, { fields: [demandHistory.userId], references: [users.id] }),
}));
