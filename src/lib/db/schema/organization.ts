import { relations, sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex, type AnySQLiteColumn } from "drizzle-orm/sqlite-core";
import type { CalendarParticipant, CalendarRecurrence, CalendarReminder } from "@/modules/calendar/types";
import { users } from "./auth";
import { demands } from "./demands";
import { workflowStages } from "./workhub2";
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
  workflowStageId: text("workflow_stage_id").references(() => workflowStages.id, { onDelete: "set null" }),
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
  index("tasks_workflow_stage_idx").on(t.workflowStageId),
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

export const calendarCalendars = sqliteTable("calendar_calendars", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  color: text("color").notNull().default("#1a73e8"),
  visible: integer("visible", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
});

export const calendarEvents = sqliteTable("calendar_events", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  startAt: integer("start_at", { mode: "timestamp_ms" }).notNull(),
  endAt: integer("end_at", { mode: "timestamp_ms" }),
  allDay: integer("all_day", { mode: "boolean" }).notNull().default(false),
  timeZone: text("time_zone").notNull().default("America/Sao_Paulo"),
  location: text("location"),
  categoryId: text("category_id").references(() => categories.id, { onDelete: "set null" }),
  projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
  calendarId: text("calendar_id").references(() => calendarCalendars.id, { onDelete: "set null" }),
  type: text("type", { enum: ["PESSOAL", "PROFISSIONAL", "OUTRO"] }).notNull().default("PROFISSIONAL"),
  color: text("color"),
  recurrence: text("recurrence", { mode: "json" }).$type<CalendarRecurrence | null>(),
  reminders: text("reminders", { mode: "json" }).$type<CalendarReminder[]>().notNull().default(sql`'[]'`),
  participants: text("participants", { mode: "json" }).$type<CalendarParticipant[]>().notNull().default(sql`'[]'`),
  recurrenceOverrideOf: text("recurrence_override_of"),
  recurrenceOriginalStartAt: integer("recurrence_original_start_at", { mode: "timestamp_ms" }),
  relatedTaskId: text("related_task_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("calendar_events_start_idx").on(t.startAt),
  index("calendar_events_project_idx").on(t.projectId),
  index("calendar_events_category_idx").on(t.categoryId),
  index("calendar_events_calendar_idx").on(t.calendarId),
  index("calendar_events_recurrence_idx").on(t.recurrenceOverrideOf),
]);

export const calendarEventExceptions = sqliteTable("calendar_event_exceptions", {
  id: text("id").primaryKey(),
  eventId: text("event_id").notNull().references(() => calendarEvents.id, { onDelete: "cascade" }),
  originalStartAt: integer("original_start_at", { mode: "timestamp_ms" }).notNull(),
  cancelled: integer("cancelled", { mode: "boolean" }).notNull().default(true),
  overrideEventId: text("override_event_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  uniqueIndex("calendar_event_exceptions_occurrence_uidx").on(t.eventId, t.originalStartAt),
  index("calendar_event_exceptions_event_idx").on(t.eventId),
]);

export const calendarReminderSends = sqliteTable("calendar_reminder_sends", {
  id: text("id").primaryKey(),
  eventId: text("event_id").notNull(),
  occurrenceStartAt: integer("occurrence_start_at", { mode: "timestamp_ms" }).notNull(),
  minutesBefore: integer("minutes_before").notNull(),
  sentAt: integer("sent_at", { mode: "timestamp_ms" }).notNull(),
}, (t) => [
  uniqueIndex("calendar_reminder_sends_uidx").on(t.eventId, t.occurrenceStartAt, t.minutesBefore),
  index("calendar_reminder_sends_sent_idx").on(t.sentAt),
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
export const calendarEventsRelations = relations(calendarEvents, ({ one }) => ({ category: one(categories, { fields: [calendarEvents.categoryId], references: [categories.id] }), project: one(projects, { fields: [calendarEvents.projectId], references: [projects.id] }), calendar: one(calendarCalendars, { fields: [calendarEvents.calendarId], references: [calendarCalendars.id] }) }));
export const knowledgeNotesRelations = relations(knowledgeNotes, ({ one }) => ({ category: one(categories, { fields: [knowledgeNotes.categoryId], references: [categories.id] }), project: one(projects, { fields: [knowledgeNotes.projectId], references: [projects.id] }) }));
export const projectIdeasRelations = relations(projectIdeas, ({ one }) => ({ project: one(projects, { fields: [projectIdeas.projectId], references: [projects.id] }) }));
