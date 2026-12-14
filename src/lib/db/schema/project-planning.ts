import { relations, sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { projects } from "./projects";

/** Status compartilhado pelo planejamento (etapas e itens de planejamento). */
export const projectPlanningStatusValues = ["PLANEJADA", "EM_ANDAMENTO", "CONCLUIDA", "CANCELADA"] as const;
export const projectPlanningPriorityValues = ["BAIXA", "MEDIA", "ALTA", "CRITICA"] as const;
export const projectTechnologyStatusValues = ["PLANNED", "CONFIGURED", "DISCARDED"] as const;
export const projectFeatureStatusValues = ["NAO_INICIADA", "PLANEJADA", "EM_DESENVOLVIMENTO", "CONCLUIDA", "CANCELADA"] as const;

export type ProjectPlanningStatus = (typeof projectPlanningStatusValues)[number];
export type ProjectPlanningPriority = (typeof projectPlanningPriorityValues)[number];
export type ProjectTechnologyStatus = (typeof projectTechnologyStatusValues)[number];
export type ProjectFeatureStatus = (typeof projectFeatureStatusValues)[number];

const timestamp = () => integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`);
const updatedTimestamp = () => integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`);

export const projectStrategies = sqliteTable("project_strategies", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  vision: text("vision"),
  specificObjectives: text("specific_objectives"),
  identifiedProblem: text("identified_problem"),
  proposedSolution: text("proposed_solution"),
  targetAudience: text("target_audience"),
  differentiators: text("differentiators"),
  valueProposition: text("value_proposition"),
  revenueSources: text("revenue_sources"),
  requirementsConstraints: text("requirements_constraints"),
  createdAt: timestamp(),
  updatedAt: updatedTimestamp(),
}, (t) => [uniqueIndex("project_strategies_project_uidx").on(t.projectId)]);

export const projectArchitectures = sqliteTable("project_architectures", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  architectureType: text("architecture_type"),
  systemOrganization: text("system_organization"),
  frontend: text("frontend"),
  backend: text("backend"),
  database: text("database"),
  apisIntegrations: text("apis_integrations"),
  authAuthorization: text("auth_authorization"),
  hostingInfrastructure: text("hosting_infrastructure"),
  environments: text("environments"),
  folderStructure: text("folder_structure"),
  folderStructureNotes: text("folder_structure_notes"),
  flowDescription: text("flow_description"),
  importantFlows: text("important_flows"),
  businessRules: text("business_rules"),
  createdAt: timestamp(),
  updatedAt: updatedTimestamp(),
}, (t) => [uniqueIndex("project_architectures_project_uidx").on(t.projectId)]);

export const projectTechnologies = sqliteTable("project_technologies", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category"),
  purpose: text("purpose"),
  officialUrl: text("official_url"),
  notes: text("notes"),
  status: text("status", { enum: projectTechnologyStatusValues }).notNull().default("PLANNED"),
  position: integer("position").notNull().default(0),
  createdAt: timestamp(),
  updatedAt: updatedTimestamp(),
}, (t) => [
  index("project_technologies_project_idx").on(t.projectId),
  index("project_technologies_category_idx").on(t.category),
  index("project_technologies_status_idx").on(t.status),
]);

export const projectModules = sqliteTable("project_modules", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  position: integer("position").notNull().default(0),
  createdAt: timestamp(),
  updatedAt: updatedTimestamp(),
}, (t) => [index("project_modules_project_idx").on(t.projectId)]);

export const projectFeatures = sqliteTable("project_features", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  moduleId: text("module_id").references(() => projectModules.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  description: text("description"),
  objective: text("objective"),
  priority: text("priority", { enum: projectPlanningPriorityValues }).notNull().default("MEDIA"),
  status: text("status", { enum: projectFeatureStatusValues }).notNull().default("NAO_INICIADA"),
  requirements: text("requirements"),
  technicalNotes: text("technical_notes"),
  position: integer("position").notNull().default(0),
  createdAt: timestamp(),
  updatedAt: updatedTimestamp(),
}, (t) => [
  index("project_features_project_idx").on(t.projectId),
  index("project_features_module_idx").on(t.moduleId),
  index("project_features_priority_idx").on(t.priority),
  index("project_features_status_idx").on(t.status),
]);

export const projectDataModels = sqliteTable("project_data_models", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  databaseChoice: text("database_choice"),
  entities: text("entities"),
  tables: text("tables"),
  fields: text("fields"),
  dataTypes: text("data_types"),
  relationships: text("relationships"),
  integrityRules: text("integrity_rules"),
  notes: text("notes"),
  diagram: text("diagram"),
  createdAt: timestamp(),
  updatedAt: updatedTimestamp(),
}, (t) => [uniqueIndex("project_data_models_project_uidx").on(t.projectId)]);

export const projectStages = sqliteTable("project_stages", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  startDate: integer("start_date", { mode: "timestamp_ms" }),
  endDate: integer("end_date", { mode: "timestamp_ms" }),
  status: text("status", { enum: projectPlanningStatusValues }).notNull().default("PLANEJADA"),
  priority: text("priority", { enum: projectPlanningPriorityValues }).notNull().default("MEDIA"),
  notes: text("notes"),
  position: integer("position").notNull().default(0),
  createdAt: timestamp(),
  updatedAt: updatedTimestamp(),
}, (t) => [
  index("project_stages_project_idx").on(t.projectId),
  index("project_stages_status_idx").on(t.status),
  index("project_stages_priority_idx").on(t.priority),
]);

export const projectDocuments = sqliteTable("project_documents", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  category: text("category"),
  content: text("content"),
  createdAt: timestamp(),
  updatedAt: updatedTimestamp(),
}, (t) => [
  index("project_documents_project_idx").on(t.projectId),
  index("project_documents_category_idx").on(t.category),
]);

export const projectAdrs = sqliteTable("project_adrs", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  context: text("context"),
  decision: text("decision"),
  alternatives: text("alternatives"),
  rationale: text("rationale"),
  consequences: text("consequences"),
  decisionDate: integer("decision_date", { mode: "timestamp_ms" }),
  createdAt: timestamp(),
  updatedAt: updatedTimestamp(),
}, (t) => [index("project_adrs_project_idx").on(t.projectId)]);

export const projectStrategiesRelations = relations(projectStrategies, ({ one }) => ({
  project: one(projects, { fields: [projectStrategies.projectId], references: [projects.id] }),
}));

export const projectArchitecturesRelations = relations(projectArchitectures, ({ one }) => ({
  project: one(projects, { fields: [projectArchitectures.projectId], references: [projects.id] }),
}));

export const projectTechnologiesRelations = relations(projectTechnologies, ({ one }) => ({
  project: one(projects, { fields: [projectTechnologies.projectId], references: [projects.id] }),
}));

export const projectModulesRelations = relations(projectModules, ({ one, many }) => ({
  project: one(projects, { fields: [projectModules.projectId], references: [projects.id] }),
  features: many(projectFeatures),
}));

export const projectFeaturesRelations = relations(projectFeatures, ({ one }) => ({
  project: one(projects, { fields: [projectFeatures.projectId], references: [projects.id] }),
  module: one(projectModules, { fields: [projectFeatures.moduleId], references: [projectModules.id] }),
}));

export const projectDataModelsRelations = relations(projectDataModels, ({ one }) => ({
  project: one(projects, { fields: [projectDataModels.projectId], references: [projects.id] }),
}));

export const projectStagesRelations = relations(projectStages, ({ one }) => ({
  project: one(projects, { fields: [projectStages.projectId], references: [projects.id] }),
}));

export const projectDocumentsRelations = relations(projectDocuments, ({ one }) => ({
  project: one(projects, { fields: [projectDocuments.projectId], references: [projects.id] }),
}));

export const projectAdrsRelations = relations(projectAdrs, ({ one }) => ({
  project: one(projects, { fields: [projectAdrs.projectId], references: [projects.id] }),
}));
