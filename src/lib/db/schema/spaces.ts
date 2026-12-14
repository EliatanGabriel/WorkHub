import { projects } from "./projects";
import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

const createdAt = integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`);
const updatedAt = integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`);
const id = text("id").primaryKey();

export const workNotes = sqliteTable("work_notes", { id, title: text("title").notNull(), content: text("content").notNull().default(""), category: text("category"), projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }), favorite: integer("favorite", { mode: "boolean" }).notNull().default(false), createdAt, updatedAt }, (t) => [index("work_notes_category_idx").on(t.category)]);

export const activityReportCategoryValues = ["Pesquisa", "Visita técnica", "Reunião", "Acompanhamento", "Outros"] as const;
export type ActivityReportCategory = (typeof activityReportCategoryValues)[number];

export const activityReports = sqliteTable("activity_reports", {
  id,
  title: text("title").notNull(),
  category: text("category", { enum: activityReportCategoryValues }).notNull().default("Outros"),
  activityDate: text("activity_date").notNull(),
  description: text("description").notNull().default(""),
  createdAt,
  updatedAt,
}, (t) => [
  index("activity_reports_activity_date_idx").on(t.activityDate),
  index("activity_reports_category_idx").on(t.category),
]);
