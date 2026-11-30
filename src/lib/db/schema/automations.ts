import { relations, sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const automationTypeValues = ["DEADLINE_REMINDER", "BUG_ESCALATION", "CI_TRIGGER"] as const;
export const automationTriggerValues = ["MANUAL", "SCHEDULE", "CI"] as const;
export const automationRunStatusValues = ["SUCESSO", "FALHA"] as const;
export type AutomationType = (typeof automationTypeValues)[number];
export type AutomationTrigger = (typeof automationTriggerValues)[number];
export type AutomationRunStatus = (typeof automationRunStatusValues)[number];
export type AutomationConfig = Record<string, unknown>;

export const automations = sqliteTable("automations", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  type: text("type", { enum: automationTypeValues }).notNull(),
  trigger: text("trigger", { enum: automationTriggerValues }).notNull().default("SCHEDULE"),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(false),
  intervalMinutes: integer("interval_minutes").notNull().default(60),
  config: text("config", { mode: "json" }).$type<AutomationConfig>().notNull().default(sql`'{}'`),
  nextRunAt: integer("next_run_at", { mode: "timestamp_ms" }),
  lastRunAt: integer("last_run_at", { mode: "timestamp_ms" }),
  lastStatus: text("last_status"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("automations_enabled_idx").on(t.enabled),
  index("automations_trigger_idx").on(t.trigger),
  index("automations_next_run_idx").on(t.nextRunAt),
]);

export const automationRuns = sqliteTable("automation_runs", {
  id: text("id").primaryKey(),
  automationId: text("automation_id").notNull().references(() => automations.id, { onDelete: "cascade" }),
  trigger: text("trigger", { enum: automationTriggerValues }).notNull(),
  status: text("status", { enum: automationRunStatusValues }).notNull(),
  startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }).notNull(),
  itemsAffected: integer("items_affected").notNull().default(0),
  summary: text("summary", { mode: "json" }).$type<AutomationConfig>().notNull().default(sql`'{}'`),
  error: text("error"),
  dedupeKey: text("dedupe_key"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("automation_runs_automation_idx").on(t.automationId),
  index("automation_runs_created_idx").on(t.createdAt),
  uniqueIndex("automation_runs_dedupe_uidx").on(t.dedupeKey),
]);

export const automationsRelations = relations(automations, ({ many }) => ({ runs: many(automationRuns) }));
export const automationRunsRelations = relations(automationRuns, ({ one }) => ({
  automation: one(automations, { fields: [automationRuns.automationId], references: [automations.id] }),
}));
