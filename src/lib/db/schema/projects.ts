import { relations, sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { users } from "./auth";

export const projectStatusValues = ["not_started", "active", "paused", "completed", "archived"] as const;
export const releaseStatusValues = ["PLANNED", "IN_PROGRESS", "RELEASED", "CANCELLED"] as const;
export const milestoneKindValues = ["MILESTONE", "SPRINT"] as const;
export const milestoneStatusValues = ["PLANEJADA", "ATIVA", "CONCLUIDA", "CANCELADA"] as const;
export type ProjectStatus = (typeof projectStatusValues)[number];

export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  identifier: text("identifier").notNull().unique(),
  category: text("category"),
  status: text("status", { enum: projectStatusValues }).notNull().default("active"),
  progress: integer("progress").notNull().default(0),
  technologies: text("technologies", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  repositoryUrl: text("repository_url"),
  startDate: integer("start_date", { mode: "timestamp_ms" }),
  endDate: integer("end_date", { mode: "timestamp_ms" }),
  notes: text("notes"),
  createdById: text("created_by_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
});

export const projectVersions = sqliteTable("project_versions", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  number: text("number"),
  status: text("status", { enum: releaseStatusValues }).notNull().default("PLANNED"),
  targetDate: integer("target_date", { mode: "timestamp_ms" }),
  releasedAt: integer("released_at", { mode: "timestamp_ms" }),
  changelog: text("changelog"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
});

export const milestones = sqliteTable("milestones", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  goal: text("goal"),
  kind: text("kind", { enum: milestoneKindValues }).notNull().default("MILESTONE"),
  status: text("status", { enum: milestoneStatusValues }).notNull().default("PLANEJADA"),
  startDate: integer("start_date", { mode: "timestamp_ms" }),
  endDate: integer("end_date", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("milestones_project_idx").on(t.projectId),
  index("milestones_status_idx").on(t.status),
]);

export const projectsRelations = relations(projects, ({ one, many }) => ({
  createdBy: one(users, { fields: [projects.createdById], references: [users.id] }),
  versions: many(projectVersions),
  milestones: many(milestones),
}));

export const projectVersionsRelations = relations(projectVersions, ({ one }) => ({
  project: one(projects, { fields: [projectVersions.projectId], references: [projects.id] }),
}));

export const milestonesRelations = relations(milestones, ({ one }) => ({
  project: one(projects, { fields: [milestones.projectId], references: [projects.id] }),
}));
