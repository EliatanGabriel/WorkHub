import { relations, sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { tasks } from "./organization";

export const taskDependencyTypeValues = ["FINISH_TO_START", "START_TO_START", "FINISH_TO_FINISH", "START_TO_FINISH"] as const;
export type TaskDependencyType = (typeof taskDependencyTypeValues)[number];

export const taskDependencies = sqliteTable("task_dependencies", {
  id: text("id").primaryKey(),
  fromTaskId: text("from_task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  toTaskId: text("to_task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  type: text("type", { enum: taskDependencyTypeValues }).notNull().default("FINISH_TO_START"),
  lagDays: integer("lag_days").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("task_dependencies_from_idx").on(t.fromTaskId),
  index("task_dependencies_to_idx").on(t.toTaskId),
]);

export const taskDependenciesRelations = relations(taskDependencies, ({ one }) => ({
  fromTask: one(tasks, { relationName: "task_dependency_from", fields: [taskDependencies.fromTaskId], references: [tasks.id] }),
  toTask: one(tasks, { relationName: "task_dependency_to", fields: [taskDependencies.toTaskId], references: [tasks.id] }),
}));
