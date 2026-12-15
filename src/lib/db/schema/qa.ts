import { relations, sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { projectVersions, projects } from "./projects";
import { demands } from "./demands";

export const qaPlanStatusValues = ["RASCUNHO", "ATIVO", "CONCLUIDO", "ARQUIVADO"] as const;
export const qaCaseStatusValues = ["ATIVO", "ARQUIVADO"] as const;
export const qaCasePriorityValues = ["BAIXA", "MEDIA", "ALTA", "CRITICA"] as const;
export const qaExecutionResultValues = ["APROVADO", "REPROVADO", "BLOQUEADO", "NAO_EXECUTADO"] as const;
export const qaPlatformValues = ["WEB", "ANDROID", "IOS", "OUTRO"] as const;
export const qaRunStatusValues = ["EM_ANDAMENTO", "CONCLUIDA", "CANCELADA"] as const;

export type QaPlanStatus = (typeof qaPlanStatusValues)[number];
export type QaCaseStatus = (typeof qaCaseStatusValues)[number];
export type QaExecutionResult = (typeof qaExecutionResultValues)[number];
export type QaPlatform = (typeof qaPlatformValues)[number];
export type QaRunStatus = (typeof qaRunStatusValues)[number];
export type QaStep = { order: number; action: string; expected?: string };
export type QaChecklistItem = { title: string; done: boolean };

export const qaPlans = sqliteTable("qa_plans", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  objective: text("objective"),
  scope: text("scope"),
  preconditions: text("preconditions"),
  status: text("status", { enum: qaPlanStatusValues }).notNull().default("RASCUNHO"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [index("qa_plans_project_idx").on(t.projectId), index("qa_plans_status_idx").on(t.status)]);

export const qaSuites = sqliteTable("qa_suites", {
  id: text("id").primaryKey(),
  planId: text("plan_id").notNull().references(() => qaPlans.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [index("qa_suites_plan_idx").on(t.planId)]);

export const qaCases = sqliteTable("qa_cases", {
  id: text("id").primaryKey(),
  code: text("code").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  planId: text("plan_id").notNull().references(() => qaPlans.id, { onDelete: "cascade" }),
  suiteId: text("suite_id").references(() => qaSuites.id, { onDelete: "set null" }),
  demandId: text("demand_id").references(() => demands.id, { onDelete: "set null" }),
  preconditions: text("preconditions"),
  steps: text("steps", { mode: "json" }).$type<QaStep[]>().notNull().default(sql`'[]'`),
  expectedResult: text("expected_result"),
  acceptanceCriteria: text("acceptance_criteria"),
  checklist: text("checklist", { mode: "json" }).$type<QaChecklistItem[]>().notNull().default(sql`'[]'`),
  priority: text("priority", { enum: qaCasePriorityValues }).notNull().default("MEDIA"),
  category: text("category"),
  status: text("status", { enum: qaCaseStatusValues }).notNull().default("ATIVO"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  uniqueIndex("qa_cases_code_uidx").on(t.code),
  index("qa_cases_project_idx").on(t.projectId),
  index("qa_cases_demand_idx").on(t.demandId),
  index("qa_cases_priority_idx").on(t.priority),
  index("qa_cases_status_idx").on(t.status),
  index("qa_cases_plan_idx").on(t.planId),
  index("qa_cases_suite_idx").on(t.suiteId),
]);

export const qaRuns = sqliteTable("qa_runs", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  planId: text("plan_id").notNull().references(() => qaPlans.id, { onDelete: "cascade" }),
  suiteId: text("suite_id").references(() => qaSuites.id, { onDelete: "set null" }),
  projectVersionId: text("project_version_id").references(() => projectVersions.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  status: text("status", { enum: qaRunStatusValues }).notNull().default("EM_ANDAMENTO"),
  environment: text("environment"),
  platform: text("platform", { enum: qaPlatformValues }).notNull().default("WEB"),
  testedVersion: text("tested_version"),
  gitBranch: text("git_branch"),
  totalCases: integer("total_cases").notNull().default(0),
  executedCases: integer("executed_cases").notNull().default(0),
  startedAt: integer("started_at", { mode: "timestamp_ms" }),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("qa_runs_project_idx").on(t.projectId),
  index("qa_runs_plan_idx").on(t.planId),
  index("qa_runs_suite_idx").on(t.suiteId),
  index("qa_runs_status_idx").on(t.status),
]);

export const qaExecutions = sqliteTable("qa_executions", {
  id: text("id").primaryKey(),
  caseId: text("case_id").notNull().references(() => qaCases.id, { onDelete: "cascade" }),
  planId: text("plan_id").notNull().references(() => qaPlans.id, { onDelete: "cascade" }),
  suiteId: text("suite_id").references(() => qaSuites.id, { onDelete: "set null" }),
  runId: text("run_id").references(() => qaRuns.id, { onDelete: "set null" }),
  projectVersionId: text("project_version_id").references(() => projectVersions.id, { onDelete: "set null" }),
  executedAt: integer("executed_at", { mode: "timestamp_ms" }).notNull(),
  testedVersion: text("tested_version"),
  gitBranch: text("git_branch"),
  environment: text("environment"),
  platform: text("platform", { enum: qaPlatformValues }).notNull().default("WEB"),
  observations: text("observations"),
  result: text("result", { enum: qaExecutionResultValues }).notNull(),
  checklistResult: text("checklist_result", { mode: "json" }).$type<QaChecklistItem[]>().notNull().default(sql`'[]'`),
  isRetest: integer("is_retest", { mode: "boolean" }).notNull().default(false),
  demandId: text("demand_id").references(() => demands.id, { onDelete: "set null" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [
  index("qa_executions_case_idx").on(t.caseId),
  index("qa_executions_plan_idx").on(t.planId),
  index("qa_executions_run_idx").on(t.runId),
  index("qa_executions_version_idx").on(t.projectVersionId),
  index("qa_executions_demand_idx").on(t.demandId),
  index("qa_executions_result_idx").on(t.result),
  index("qa_executions_executed_idx").on(t.executedAt),
]);

export const qaPlansRelations = relations(qaPlans, ({ one, many }) => ({
  project: one(projects, { fields: [qaPlans.projectId], references: [projects.id] }),
  suites: many(qaSuites),
  cases: many(qaCases),
}));

export const qaSuitesRelations = relations(qaSuites, ({ one, many }) => ({
  plan: one(qaPlans, { fields: [qaSuites.planId], references: [qaPlans.id] }),
  cases: many(qaCases),
}));

export const qaCasesRelations = relations(qaCases, ({ one, many }) => ({
  project: one(projects, { fields: [qaCases.projectId], references: [projects.id] }),
  plan: one(qaPlans, { fields: [qaCases.planId], references: [qaPlans.id] }),
  suite: one(qaSuites, { fields: [qaCases.suiteId], references: [qaSuites.id] }),
  demand: one(demands, { fields: [qaCases.demandId], references: [demands.id] }),
  executions: many(qaExecutions),
}));

export const qaExecutionsRelations = relations(qaExecutions, ({ one }) => ({
  case: one(qaCases, { fields: [qaExecutions.caseId], references: [qaCases.id] }),
  plan: one(qaPlans, { fields: [qaExecutions.planId], references: [qaPlans.id] }),
  suite: one(qaSuites, { fields: [qaExecutions.suiteId], references: [qaSuites.id] }),
  run: one(qaRuns, { fields: [qaExecutions.runId], references: [qaRuns.id] }),
  version: one(projectVersions, { fields: [qaExecutions.projectVersionId], references: [projectVersions.id] }),
  demand: one(demands, { fields: [qaExecutions.demandId], references: [demands.id] }),
}));

export const qaRunsRelations = relations(qaRuns, ({ one, many }) => ({
  project: one(projects, { fields: [qaRuns.projectId], references: [projects.id] }),
  plan: one(qaPlans, { fields: [qaRuns.planId], references: [qaPlans.id] }),
  suite: one(qaSuites, { fields: [qaRuns.suiteId], references: [qaSuites.id] }),
  version: one(projectVersions, { fields: [qaRuns.projectVersionId], references: [projectVersions.id] }),
  executions: many(qaExecutions),
}));
