import { relations, sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { projectVersions, projects } from "./projects";
import { demands } from "./demands";
import { tasks } from "./organization";

export const inboxKindValues = ["IDEA", "TASK", "REMINDER", "NOTE"] as const;
export const inboxStatusValues = ["NEW", "PROCESSED", "DISCARDED"] as const;
export const recurrenceFrequencyValues = ["DAILY", "WEEKLY", "MONTHLY", "CUSTOM"] as const;
export const timerStatusValues = ["RUNNING", "PAUSED", "STOPPED"] as const;
export const timeEntrySourceValues = ["TIMER", "MANUAL", "POMODORO"] as const;

export const workflowEntityValues = ["DEMAND", "TASK"] as const;
export const goalScopeValues = ["PERSONAL", "PROJECT"] as const;
export const goalStatusValues = ["ACTIVE", "COMPLETED", "ARCHIVED"] as const;
export const goalTypeValues = ["PAGES", "BOOLEAN"] as const;
export const templateKindValues = ["PROJECT", "DEMAND", "TEST_PLAN", "TEST_CASE", "CHECKLIST"] as const;

export const inboxItems = sqliteTable("inbox_items", {
  id: text("id").primaryKey(),
  kind: text("kind", { enum: inboxKindValues }).notNull().default("NOTE"),
  title: text("title").notNull(),
  content: text("content"),
  status: text("status", { enum: inboxStatusValues }).notNull().default("NEW"),
  projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
  convertedEntityType: text("converted_entity_type"),
  convertedEntityId: text("converted_entity_id"),
  dueDate: integer("due_date", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("inbox_items_status_idx").on(t.status),
  index("inbox_items_created_idx").on(t.createdAt),
]);

export const taskRecurrences = sqliteTable("task_recurrences", {
  id: text("id").primaryKey(),
  taskId: text("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  frequency: text("frequency", { enum: recurrenceFrequencyValues }).notNull().default("DAILY"),
  intervalCount: integer("interval_count").notNull().default(1),
  weekdays: text("weekdays", { mode: "json" }).$type<number[]>().notNull().default(sql`'[]'`),
  monthDay: integer("month_day"),
  customDays: text("custom_days", { mode: "json" }).$type<number[]>().notNull().default(sql`'[]'`),
  startDate: integer("start_date", { mode: "timestamp_ms" }).notNull(),
  endDate: integer("end_date", { mode: "timestamp_ms" }),
  nextRunDate: integer("next_run_date", { mode: "timestamp_ms" }),
  lastGeneratedDate: integer("last_generated_date", { mode: "timestamp_ms" }),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [uniqueIndex("task_recurrences_task_uidx").on(t.taskId), index("task_recurrences_next_idx").on(t.nextRunDate)]);

export const taskOccurrences = sqliteTable("task_occurrences", {
  id: text("id").primaryKey(),
  recurrenceId: text("recurrence_id").notNull().references(() => taskRecurrences.id, { onDelete: "cascade" }),
  taskId: text("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  occurrenceDate: integer("occurrence_date", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  uniqueIndex("task_occurrences_uidx").on(t.recurrenceId, t.occurrenceDate),
  index("task_occurrences_task_idx").on(t.taskId),
]);

export const timeTimers = sqliteTable("time_timers", {
  id: text("id").primaryKey(),
  taskId: text("task_id").references(() => tasks.id, { onDelete: "set null" }),
  projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
  status: text("status", { enum: timerStatusValues }).notNull().default("RUNNING"),
  description: text("description"),
  startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
  pausedAt: integer("paused_at", { mode: "timestamp_ms" }),
  accumulatedMinutes: integer("accumulated_minutes").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [index("time_timers_status_idx").on(t.status)]);

export const timeEntries = sqliteTable("time_entries", {
  id: text("id").primaryKey(),
  taskId: text("task_id").references(() => tasks.id, { onDelete: "set null" }),
  projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
  demandId: text("demand_id").references(() => demands.id, { onDelete: "set null" }),
  description: text("description"),
  startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
  endedAt: integer("ended_at", { mode: "timestamp_ms" }).notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  source: text("source", { enum: timeEntrySourceValues }).notNull().default("MANUAL"),
  timerId: text("timer_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("time_entries_task_idx").on(t.taskId),
  index("time_entries_project_idx").on(t.projectId),
  index("time_entries_started_idx").on(t.startedAt),
]);

export const notifications = sqliteTable("notifications", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  title: text("title").notNull(),
  message: text("message"),
  entityType: text("entity_type"),
  entityId: text("entity_id"),
  link: text("link"),
  dedupeKey: text("dedupe_key").notNull(),
  isRead: integer("is_read", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  readAt: integer("read_at", { mode: "timestamp_ms" }),
}, (t) => [
  uniqueIndex("notifications_dedupe_uidx").on(t.dedupeKey),
  index("notifications_read_idx").on(t.isRead),
  index("notifications_created_idx").on(t.createdAt),
]);

export const notificationChannelValues = ["EMAIL", "PUSH", "WEBHOOK"] as const;
export const notificationDeliveryStatusValues = ["PENDING", "SENT", "FAILED", "SKIPPED"] as const;

export const notificationDeliveries = sqliteTable("notification_deliveries", {
  id: text("id").primaryKey(),
  notificationId: text("notification_id").notNull().references(() => notifications.id, { onDelete: "cascade" }),
  channel: text("channel", { enum: notificationChannelValues }).notNull(),
  target: text("target"),
  status: text("status", { enum: notificationDeliveryStatusValues }).notNull().default("PENDING"),
  attempts: integer("attempts").notNull().default(0),
  error: text("error"),
  attemptedAt: integer("attempted_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("notification_deliveries_notification_idx").on(t.notificationId),
  index("notification_deliveries_status_idx").on(t.status),
  index("notification_deliveries_created_idx").on(t.createdAt),
]);

export const releaseChecklists = sqliteTable("release_checklists", {
  id: text("id").primaryKey(),
  versionId: text("version_id").notNull().references(() => projectVersions.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  done: integer("done", { mode: "boolean" }).notNull().default(false),
  position: integer("position").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [index("release_checklists_version_idx").on(t.versionId)]);

export const bugDetails = sqliteTable("bug_details", {
  demandId: text("demand_id").primaryKey().references(() => demands.id, { onDelete: "cascade" }),
  status: text("status", { enum: ["ABERTO", "EM_ANALISE", "EM_DESENVOLVIMENTO", "CORRIGIDO", "AGUARDANDO_RETESTE", "REPROVADO", "FECHADO"] }).notNull().default("ABERTO"),
  module: text("module"),
  stepsToReproduce: text("steps_to_reproduce"),
  expectedResult: text("expected_result"),
  actualResult: text("actual_result"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
});

export const bugHistory = sqliteTable("bug_history", {
  id: text("id").primaryKey(),
  demandId: text("demand_id").notNull().references(() => demands.id, { onDelete: "cascade" }),
  action: text("action").notNull(),
  fromStatus: text("from_status"),
  toStatus: text("to_status"),
  note: text("note"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [index("bug_history_demand_idx").on(t.demandId)]);

export const bugComments = sqliteTable("bug_comments", {
  id: text("id").primaryKey(),
  bugId: text("bug_id").notNull().references(() => demands.id, { onDelete: "cascade" }),
  authorName: text("author_name").notNull().default("Eliatan"),
  content: text("content").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [index("bug_comments_bug_idx").on(t.bugId)]);

export const workflowStages = sqliteTable("workflow_stages", {
  id: text("id").primaryKey(),
  projectId: text("project_id").references(() => projects.id, { onDelete: "cascade" }),
  entityType: text("entity_type", { enum: workflowEntityValues }).notNull().default("DEMAND"),
  name: text("name").notNull(),
  color: text("color").notNull().default("#64748b"),
  position: integer("position").notNull().default(0),
  isFinal: integer("is_final", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [index("workflow_stages_project_idx").on(t.projectId)]);

export const goals = sqliteTable("goals", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  type: text("type", { enum: goalTypeValues }).notNull().default("PAGES"),
  scope: text("scope", { enum: goalScopeValues }).notNull().default("PERSONAL"),
  projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
  category: text("category").notNull().default("Geral"),
  unit: text("unit").notNull().default(""),
  targetValue: integer("target_value").notNull().default(100),
  currentValue: integer("current_value").notNull().default(0),
  startDate: integer("start_date", { mode: "timestamp_ms" }),
  dueDate: integer("due_date", { mode: "timestamp_ms" }),
  status: text("status", { enum: goalStatusValues }).notNull().default("ACTIVE"),
  completedAt: integer("completed_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [index("goals_status_idx").on(t.status), index("goals_project_idx").on(t.projectId)]);

export const goalHistory = sqliteTable("goal_history", {
  id: text("id").primaryKey(),
  goalId: text("goal_id").notNull().references(() => goals.id, { onDelete: "cascade" }),
  fromValue: integer("from_value").notNull(),
  toValue: integer("to_value").notNull(),
  note: text("note"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [index("goal_history_goal_idx").on(t.goalId)]);

export const templates = sqliteTable("templates", {
  id: text("id").primaryKey(),
  kind: text("kind", { enum: templateKindValues }).notNull(),
  name: text("name").notNull(),
  description: text("description"),
  payload: text("payload", { mode: "json" }).$type<Record<string, unknown>>().notNull().default(sql`'{}'`),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [index("templates_kind_idx").on(t.kind)]);

export const taskRecurrencesRelations = relations(taskRecurrences, ({ one, many }) => ({
  task: one(tasks, { fields: [taskRecurrences.taskId], references: [tasks.id] }),
  occurrences: many(taskOccurrences),
}));
export const taskOccurrencesRelations = relations(taskOccurrences, ({ one }) => ({
  recurrence: one(taskRecurrences, { fields: [taskOccurrences.recurrenceId], references: [taskRecurrences.id] }),
  task: one(tasks, { fields: [taskOccurrences.taskId], references: [tasks.id] }),
}));
export const goalsRelations = relations(goals, ({ many }) => ({ history: many(goalHistory) }));
export const goalHistoryRelations = relations(goalHistory, ({ one }) => ({ goal: one(goals, { fields: [goalHistory.goalId], references: [goals.id] }) }));
export const bugHistoryRelations = relations(bugHistory, ({ one }) => ({ demand: one(demands, { fields: [bugHistory.demandId], references: [demands.id] }) }));
