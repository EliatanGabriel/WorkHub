import { relations, sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, type AnySQLiteColumn } from "drizzle-orm/sqlite-core";
import { users } from "./auth";
import { demands } from "./demands";
import { milestones, projects } from "./projects";

export const taskTypeValues = ["PROFISSIONAL", "PESSOAL", "ACADEMICO", "OUTRO"] as const;
export const taskPriorityValues = ["BAIXA", "MEDIA", "ALTA", "CRITICA"] as const;
export const taskStatusValues = ["A_FAZER", "EM_ANDAMENTO", "CONCLUIDA", "CANCELADA"] as const;
export type TaskType = (typeof taskTypeValues)[number];
export type TaskPriority = (typeof taskPriorityValues)[number];
export type TaskStatus = (typeof taskStatusValues)[number];

export const projectIdeaStatusValues = ["NOVA", "EM_ANALISE", "APROVADA", "DESCARTADA"] as const;
export const projectIdeaPriorityValues = ["BAIXA", "MEDIA", "ALTA"] as const;
export type ProjectIdeaStatus = (typeof projectIdeaStatusValues)[number];
export type ProjectIdeaPriority = (typeof projectIdeaPriorityValues)[number];

export const categories = sqliteTable("categories", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  color: text("color").notNull().default("#64748b"),
  archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
});

export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  categoryId: text("category_id").references(() => categories.id, { onDelete: "set null" }),
  type: text("type", { enum: taskTypeValues }).notNull().default("PROFISSIONAL"),
  projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
  demandId: text("demand_id").references(() => demands.id, { onDelete: "set null" }),
  milestoneId: text("milestone_id").references(() => milestones.id, { onDelete: "set null" }),
  assigneeId: text("assignee_id").references(() => users.id, { onDelete: "set null" }),
  parentTaskId: text("parent_task_id").references((): AnySQLiteColumn => tasks.id, { onDelete: "cascade" }),
  priority: text("priority", { enum: taskPriorityValues }).notNull().default("MEDIA"),
  status: text("status", { enum: taskStatusValues }).notNull().default("A_FAZER"),
  startDate: integer("start_date", { mode: "timestamp_ms" }),
  dueDate: integer("due_date", { mode: "timestamp_ms" }),
  dueTime: text("due_time"),
  estimatedMinutes: integer("estimated_minutes"),
  notes: text("notes"),
  completedAt: integer("completed_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("tasks_category_idx").on(t.categoryId),
  index("tasks_project_idx").on(t.projectId),
  index("tasks_demand_idx").on(t.demandId),
  index("tasks_milestone_idx").on(t.milestoneId),
  index("tasks_assignee_idx").on(t.assigneeId),
  index("tasks_parent_idx").on(t.parentTaskId),
  index("tasks_status_idx").on(t.status),
  index("tasks_due_date_idx").on(t.dueDate),
  index("tasks_priority_idx").on(t.priority),
]);

export const taskChecklists = sqliteTable("task_checklists", {
  id: text("id").primaryKey(),
  taskId: text("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  done: integer("done", { mode: "boolean" }).notNull().default(false),
  position: integer("position").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [index("task_checklists_task_idx").on(t.taskId)]);

export const calendarEvents = sqliteTable("calendar_events", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  startAt: integer("start_at", { mode: "timestamp_ms" }).notNull(),
  endAt: integer("end_at", { mode: "timestamp_ms" }),
  categoryId: text("category_id").references(() => categories.id, { onDelete: "set null" }),
  projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
  type: text("type", { enum: ["PESSOAL", "PROFISSIONAL", "OUTRO"] }).notNull().default("PROFISSIONAL"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("calendar_events_start_idx").on(t.startAt),
  index("calendar_events_project_idx").on(t.projectId),
  index("calendar_events_category_idx").on(t.categoryId),
]);

export const knowledgeNotes = sqliteTable("knowledge_notes", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull().default(""),
  categoryId: text("category_id").references(() => categories.id, { onDelete: "set null" }),
  projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
  tags: text("tags", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  isFavorite: integer("is_favorite", { mode: "boolean" }).notNull().default(false),
  archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("knowledge_notes_project_idx").on(t.projectId),
  index("knowledge_notes_category_idx").on(t.categoryId),
  index("knowledge_notes_favorite_idx").on(t.isFavorite),
]);

export const projectIdeas = sqliteTable("project_ideas", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull().default(""),
  projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
  status: text("status", { enum: projectIdeaStatusValues }).notNull().default("NOVA"),
  priority: text("priority", { enum: projectIdeaPriorityValues }).notNull().default("MEDIA"),
  tags: text("tags", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  isFavorite: integer("is_favorite", { mode: "boolean" }).notNull().default(false),
  archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("project_ideas_project_idx").on(t.projectId),
  index("project_ideas_status_idx").on(t.status),
  index("project_ideas_favorite_idx").on(t.isFavorite),
]);

export const categoriesRelations = relations(categories, ({ many }) => ({ tasks: many(tasks), events: many(calendarEvents), notes: many(knowledgeNotes) }));
export const tasksRelations = relations(tasks, ({ one, many }) => ({
  category: one(categories, { fields: [tasks.categoryId], references: [categories.id] }),
  project: one(projects, { fields: [tasks.projectId], references: [projects.id] }),
  demand: one(demands, { fields: [tasks.demandId], references: [demands.id] }),
  milestone: one(milestones, { fields: [tasks.milestoneId], references: [milestones.id] }),
  assignee: one(users, { fields: [tasks.assigneeId], references: [users.id] }),
  parent: one(tasks, { relationName: "task_parent", fields: [tasks.parentTaskId], references: [tasks.id] }),
  subtasks: many(tasks, { relationName: "task_parent" }),
  checklists: many(taskChecklists),
}));
export const taskChecklistsRelations = relations(taskChecklists, ({ one }) => ({ task: one(tasks, { fields: [taskChecklists.taskId], references: [tasks.id] }) }));
export const calendarEventsRelations = relations(calendarEvents, ({ one }) => ({ category: one(categories, { fields: [calendarEvents.categoryId], references: [categories.id] }), project: one(projects, { fields: [calendarEvents.projectId], references: [projects.id] }) }));
export const knowledgeNotesRelations = relations(knowledgeNotes, ({ one }) => ({ category: one(categories, { fields: [knowledgeNotes.categoryId], references: [categories.id] }), project: one(projects, { fields: [knowledgeNotes.projectId], references: [projects.id] }) }));
export const projectIdeasRelations = relations(projectIdeas, ({ one }) => ({ project: one(projects, { fields: [projectIdeas.projectId], references: [projects.id] }) }));
