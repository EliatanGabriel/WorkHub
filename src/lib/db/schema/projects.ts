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
  technologies: text("technologies", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  link1: text("link1"),
  link2: text("link2"),
  link3: text("link3"),
  startDate: integer("start_date", { mode: "timestamp_ms" }),
  endDate: integer("end_date", { mode: "timestamp_ms" }),
  notes: text("notes"),
  problem: text("problem"),
  mainObjective: text("main_objective"),
  targetAudience: text("target_audience"),
  projectType: text("project_type"),
  businessModel: text("business_model"),
  createdById: text("created_by_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [index("projects_status_idx").on(t.status), index("projects_updated_idx").on(t.updatedAt)]);

export const projectLinkTypeValues = ["REPO", "DEPLOY", "DOCS", "DESIGN", "OTHER"] as const;
export type ProjectLinkType = (typeof projectLinkTypeValues)[number];

export const projectLinks = sqliteTable("project_links", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  type: text("type", { enum: projectLinkTypeValues }).notNull().default("OTHER"),
  label: text("label").notNull(),
  url: text("url").notNull(),
  position: integer("position").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("project_links_project_idx").on(t.projectId),
  index("project_links_type_idx").on(t.type),
]);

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
}, (t) => [index("project_versions_project_idx").on(t.projectId)]);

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
  links: many(projectLinks),
}));

export const projectLinksRelations = relations(projectLinks, ({ one }) => ({
  project: one(projects, { fields: [projectLinks.projectId], references: [projects.id] }),
}));

export const projectVersionsRelations = relations(projectVersions, ({ one }) => ({
  project: one(projects, { fields: [projectVersions.projectId], references: [projects.id] }),
}));

export const milestonesRelations = relations(milestones, ({ one }) => ({
  project: one(projects, { fields: [milestones.projectId], references: [projects.id] }),
}));
