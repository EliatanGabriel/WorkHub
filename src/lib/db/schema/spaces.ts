import { projects } from "./projects";
import { relations, sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const createdAt = integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`);
const updatedAt = integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`);
const id = text("id").primaryKey();

// ---------- Organização pessoal ----------
export const personalCategories = sqliteTable("personal_categories", { id, name: text("name").notNull(), color: text("color").notNull().default("#33b679"), createdAt }, (t) => [uniqueIndex("personal_categories_name_uidx").on(t.name)]);
export const personalTasks = sqliteTable("personal_tasks", {
  id, title: text("title").notNull(), description: text("description"), categoryId: text("category_id").references(() => personalCategories.id, { onDelete: "set null" }), priority: text("priority", { enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"] }).notNull().default("MEDIUM"), status: text("status", { enum: ["TODO", "IN_PROGRESS", "DONE", "CANCELED"] }).notNull().default("TODO"), dueDate: text("due_date"), dueTime: text("due_time"), notes: text("notes"), position: integer("position").notNull().default(0), recurrence: text("recurrence", { enum: ["NONE", "DAILY", "WEEKLY", "MONTHLY", "YEARLY"] }).notNull().default("NONE"), completedAt: integer("completed_at", { mode: "timestamp_ms" }), createdAt, updatedAt,
}, (t) => [index("personal_tasks_status_idx").on(t.status), index("personal_tasks_due_idx").on(t.dueDate), index("personal_tasks_category_idx").on(t.categoryId)]);
export const personalSubtasks = sqliteTable("personal_subtasks", { id, taskId: text("task_id").notNull().references(() => personalTasks.id, { onDelete: "cascade" }), title: text("title").notNull(), done: integer("done", { mode: "boolean" }).notNull().default(false), position: integer("position").notNull().default(0), createdAt }, (t) => [index("personal_subtasks_task_idx").on(t.taskId)]);
export const personalHabits = sqliteTable("personal_habits", { id, name: text("name").notNull(), description: text("description"), frequency: text("frequency", { enum: ["DAILY", "WEEKDAYS", "WEEKLY", "CUSTOM"] }).notNull().default("DAILY"), targetDays: integer("target_days").notNull().default(1), weekdays: text("weekdays", { mode: "json" }).$type<number[]>().notNull().default(sql`'[]'`), category: text("category"), startDate: text("start_date").notNull(), active: integer("active", { mode: "boolean" }).notNull().default(true), createdAt, updatedAt }, (t) => [index("personal_habits_active_idx").on(t.active)]);
export const personalHabitEntries = sqliteTable("personal_habit_entries", { id, habitId: text("habit_id").notNull().references(() => personalHabits.id, { onDelete: "cascade" }), date: text("date").notNull(), value: integer("value").notNull().default(1), createdAt }, (t) => [uniqueIndex("personal_habit_entries_day_uidx").on(t.habitId, t.date)]);
export const personalRoutines = sqliteTable("personal_routines", { id, name: text("name").notNull(), description: text("description"), frequency: text("frequency", { enum: ["DAILY", "WEEKDAYS", "WEEKLY", "MONTHLY"] }).notNull().default("DAILY"), weekdays: text("weekdays", { mode: "json" }).$type<number[]>().notNull().default(sql`'[]'`), timeOfDay: text("time_of_day"), active: integer("active", { mode: "boolean" }).notNull().default(true), createdAt, updatedAt }, (t) => [index("personal_routines_active_idx").on(t.active)]);
export const personalRoutineItems = sqliteTable("personal_routine_items", { id, routineId: text("routine_id").notNull().references(() => personalRoutines.id, { onDelete: "cascade" }), title: text("title").notNull(), position: integer("position").notNull().default(0), createdAt }, (t) => [index("personal_routine_items_routine_idx").on(t.routineId)]);
export const personalRoutineChecks = sqliteTable("personal_routine_checks", { id, itemId: text("item_id").notNull().references(() => personalRoutineItems.id, { onDelete: "cascade" }), date: text("date").notNull(), createdAt }, (t) => [uniqueIndex("personal_routine_checks_day_uidx").on(t.itemId, t.date)]);
export const personalNotes = sqliteTable("personal_notes", { id, title: text("title").notNull(), content: text("content").notNull().default(""), category: text("category"), favorite: integer("favorite", { mode: "boolean" }).notNull().default(false), archived: integer("archived", { mode: "boolean" }).notNull().default(false), createdAt, updatedAt }, (t) => [index("personal_notes_category_idx").on(t.category), index("personal_notes_favorite_idx").on(t.favorite), index("personal_notes_archived_idx").on(t.archived)]);

// ---------- Desenvolvimento pessoal ----------
export const growthGoals = sqliteTable("growth_goals", {
  id, title: text("title").notNull(), description: text("description"), horizon: text("horizon", { enum: ["SHORT", "MEDIUM", "LONG", "DAILY", "WEEKLY", "MONTHLY", "YEARLY", "LONG_TERM"] }).notNull().default("MEDIUM"), category: text("category"), measurable: integer("measurable", { mode: "boolean" }).notNull().default(true), currentValue: integer("current_value").notNull().default(0), targetValue: integer("target_value").notNull().default(100), unit: text("unit"), startDate: text("start_date"), dueDate: text("due_date"), status: text("status", { enum: ["ACTIVE", "COMPLETED", "ARCHIVED"] }).notNull().default("ACTIVE"), completedAt: integer("completed_at", { mode: "timestamp_ms" }), createdAt, updatedAt,
}, (t) => [index("growth_goals_status_idx").on(t.status), index("growth_goals_horizon_idx").on(t.horizon), index("growth_goals_due_idx").on(t.dueDate)]);
export const growthSteps = sqliteTable("growth_steps", { id, goalId: text("goal_id").notNull().references(() => growthGoals.id, { onDelete: "cascade" }), title: text("title").notNull(), done: integer("done", { mode: "boolean" }).notNull().default(false), dueDate: text("due_date"), position: integer("position").notNull().default(0), createdAt }, (t) => [index("growth_steps_goal_idx").on(t.goalId)]);
export const growthGoalHistory = sqliteTable("growth_goal_history", { id, goalId: text("goal_id").notNull().references(() => growthGoals.id, { onDelete: "cascade" }), fromValue: integer("from_value").notNull(), toValue: integer("to_value").notNull(), note: text("note"), createdAt }, (t) => [index("growth_goal_history_goal_idx").on(t.goalId)]);
export const growthSubjects = sqliteTable("growth_subjects", { id, name: text("name").notNull(), description: text("description"), category: text("category"), color: text("color").notNull().default("#8e24aa"), targetHours: integer("target_hours").notNull().default(0), createdAt, updatedAt }, (t) => [uniqueIndex("growth_subjects_name_uidx").on(t.name)]);
export const growthStudySessions = sqliteTable("growth_study_sessions", { id, subjectId: text("subject_id").notNull().references(() => growthSubjects.id, { onDelete: "cascade" }), date: text("date").notNull(), durationMinutes: integer("duration_minutes").notNull(), notes: text("notes"), createdAt }, (t) => [index("growth_study_sessions_subject_idx").on(t.subjectId), index("growth_study_sessions_date_idx").on(t.date)]);
export const growthStudyPlans = sqliteTable("growth_study_plans", { id, subjectId: text("subject_id").notNull().references(() => growthSubjects.id, { onDelete: "cascade" }), title: text("title").notNull(), scheduledDate: text("scheduled_date").notNull(), durationMinutes: integer("duration_minutes").notNull().default(30), done: integer("done", { mode: "boolean" }).notNull().default(false), createdAt }, (t) => [index("growth_study_plans_date_idx").on(t.scheduledDate)]);
export const growthProjects = sqliteTable("growth_projects", { id, name: text("name").notNull(), description: text("description"), category: text("category"), objective: text("objective"), goalId: text("goal_id").references(() => growthGoals.id, { onDelete: "set null" }), priority: text("priority", { enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"] }).notNull().default("MEDIUM"), status: text("status", { enum: ["PLANNING", "ACTIVE", "PAUSED", "COMPLETED", "ARCHIVED"] }).notNull().default("ACTIVE"), startDate: text("start_date"), dueDate: text("due_date"), progress: integer("progress").notNull().default(0), createdAt, updatedAt }, (t) => [index("growth_projects_status_idx").on(t.status), index("growth_projects_goal_idx").on(t.goalId)]);
export const growthReadings = sqliteTable("growth_readings", { id, title: text("title").notNull(), author: text("author"), kind: text("kind", { enum: ["BOOK", "ARTICLE", "COURSE", "DOCUMENTATION", "MATERIAL"] }).notNull().default("BOOK"), link: text("link"), description: text("description"), rating: integer("rating"), status: text("status", { enum: ["TO_READ", "READING", "DONE", "ARCHIVED"] }).notNull().default("TO_READ"), progress: integer("progress").notNull().default(0), category: text("category"), notes: text("notes"), skillId: text("skill_id").references(() => growthSkills.id, { onDelete: "set null" }), createdAt, updatedAt }, (t) => [index("growth_readings_status_idx").on(t.status), index("growth_readings_skill_idx").on(t.skillId)]);
export const growthSkills = sqliteTable("growth_skills", { id, name: text("name").notNull(), description: text("description"), category: text("category"), objective: text("objective"), dueDate: text("due_date"), currentLevel: integer("current_level").notNull().default(1), desiredLevel: integer("desired_level").notNull().default(5), plan: text("plan"), createdAt, updatedAt }, (t) => [uniqueIndex("growth_skills_name_uidx").on(t.name)]);
export const growthSkillHistory = sqliteTable("growth_skill_history", { id, skillId: text("skill_id").notNull().references(() => growthSkills.id, { onDelete: "cascade" }), fromLevel: integer("from_level").notNull(), toLevel: integer("to_level").notNull(), note: text("note"), createdAt }, (t) => [index("growth_skill_history_skill_idx").on(t.skillId)]);
export const growthJournal = sqliteTable("growth_journal", { id, date: text("date").notNull(), title: text("title"), content: text("content").notNull(), category: text("category"), favorite: integer("favorite", { mode: "boolean" }).notNull().default(false), private: integer("private", { mode: "boolean" }).notNull().default(true), createdAt, updatedAt }, (t) => [index("growth_journal_date_idx").on(t.date)]);

// ---------- Finanças ----------
export const financeCategories = sqliteTable("finance_categories", {
  id,
  name: text("name").notNull(),
  kind: text("kind", { enum: ["INCOME", "EXPENSE", "BOTH"] }).notNull().default("EXPENSE"),
  color: text("color").notNull().default("#f4511e"),
  createdAt,
}, (t) => [uniqueIndex("finance_categories_name_kind_uidx").on(t.name, t.kind)]);

export const financeSubcategories = sqliteTable("finance_subcategories", {
  id,
  categoryId: text("category_id").notNull().references(() => financeCategories.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  createdAt,
}, (t) => [uniqueIndex("finance_subcategories_category_name_uidx").on(t.categoryId, t.name)]);

export const financeAccounts = sqliteTable("finance_accounts", {
  id,
  name: text("name").notNull(),
  kind: text("kind", { enum: ["CASH", "BANK", "CHECKING", "SAVINGS", "WALLET", "DIGITAL", "OTHER", "CUSTOM"] }).notNull().default("BANK"),
  initialBalanceMinor: integer("initial_balance_minor").notNull().default(0),
  currency: text("currency").notNull().default("BRL"),
  createdAt,
  updatedAt,
}, (t) => [index("finance_accounts_kind_idx").on(t.kind)]);

export const financeTransactions = sqliteTable("finance_transactions", {
  id,
  type: text("type", { enum: ["INCOME", "EXPENSE", "TRANSFER"] }).notNull(),
  status: text("status", { enum: ["PENDING", "CLEARED", "RECONCILED", "CANCELED"] }).notNull().default("CLEARED"),
  amountMinor: integer("amount_minor").notNull(),
  description: text("description").notNull(),
  occurredOn: text("occurred_on").notNull(),
  categoryId: text("category_id").references(() => financeCategories.id, { onDelete: "set null" }),
  subcategoryId: text("subcategory_id").references(() => financeSubcategories.id, { onDelete: "set null" }),
  accountId: text("account_id").notNull().references(() => financeAccounts.id, { onDelete: "cascade" }),
  toAccountId: text("to_account_id").references(() => financeAccounts.id, { onDelete: "set null" }),
  paymentMethod: text("payment_method"),
  notes: text("notes"),
  recurrence: text("recurrence", { enum: ["NONE", "DAILY", "WEEKLY", "MONTHLY", "YEARLY"] }).notNull().default("NONE"),
  recurrenceSourceId: text("recurrence_source_id"),
  recurrenceKey: text("recurrence_key"),
  recurrenceExclusions: text("recurrence_exclusions", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  reversalOfId: text("reversal_of_id"),
  reversedAt: integer("reversed_at", { mode: "timestamp_ms" }),
  createdAt,
  updatedAt,
}, (t) => [
  index("finance_transactions_date_idx").on(t.occurredOn),
  index("finance_transactions_type_idx").on(t.type),
  index("finance_transactions_account_idx").on(t.accountId),
  index("finance_transactions_category_idx").on(t.categoryId),
  index("finance_transactions_reversal_idx").on(t.reversalOfId),
  uniqueIndex("finance_transactions_reversal_original_uidx").on(t.reversalOfId),
  uniqueIndex("finance_transactions_recurrence_occurrence_uidx").on(t.recurrenceSourceId, t.recurrenceKey),
]);

export const financeCards = sqliteTable("finance_cards", {
  id,
  name: text("name").notNull(),
  institution: text("institution"),
  accountId: text("account_id").references(() => financeAccounts.id, { onDelete: "set null" }),
  limitMinor: integer("limit_minor").notNull().default(0),
  closingDay: integer("closing_day").notNull().default(1),
  dueDay: integer("due_day").notNull().default(10),
  createdAt,
  updatedAt,
}, (t) => [index("finance_cards_account_idx").on(t.accountId)]);

export const financeCardPurchases = sqliteTable("finance_card_purchases", {
  id,
  cardId: text("card_id").notNull().references(() => financeCards.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  amountMinor: integer("amount_minor").notNull(),
  purchasedOn: text("purchased_on").notNull(),
  categoryId: text("category_id").references(() => financeCategories.id, { onDelete: "set null" }),
  subcategoryId: text("subcategory_id").references(() => financeSubcategories.id, { onDelete: "set null" }),
  installmentCount: integer("installment_count").notNull().default(1),
  createdAt,
}, (t) => [index("finance_card_purchases_card_idx").on(t.cardId), index("finance_card_purchases_date_idx").on(t.purchasedOn)]);

export const financeCardInstallments = sqliteTable("finance_card_installments", {
  id,
  purchaseId: text("purchase_id").notNull().references(() => financeCardPurchases.id, { onDelete: "cascade" }),
  cardId: text("card_id").notNull().references(() => financeCards.id, { onDelete: "cascade" }),
  installmentNumber: integer("installment_number").notNull(),
  amountMinor: integer("amount_minor").notNull(),
  dueDate: text("due_date").notNull(),
  status: text("status", { enum: ["PENDING", "CLOSED", "PAID", "CANCELED"] }).notNull().default("PENDING"),
  paidAt: integer("paid_at", { mode: "timestamp_ms" }),
  paymentTransactionId: text("payment_transaction_id").references(() => financeTransactions.id, { onDelete: "set null" }),
  createdAt,
}, (t) => [uniqueIndex("finance_card_installments_purchase_number_uidx").on(t.purchaseId, t.installmentNumber), index("finance_card_installments_due_idx").on(t.dueDate)]);

export const financePayables = sqliteTable("finance_payables", {
  id,
  title: text("title").notNull(),
  amountMinor: integer("amount_minor").notNull(),
  dueDate: text("due_date").notNull(),
  status: text("status", { enum: ["PENDING", "PAID", "CANCELED"] }).notNull().default("PENDING"),
  recurrence: text("recurrence", { enum: ["NONE", "DAILY", "WEEKLY", "MONTHLY", "YEARLY"] }).notNull().default("NONE"),
  categoryId: text("category_id").references(() => financeCategories.id, { onDelete: "set null" }),
  accountId: text("account_id").references(() => financeAccounts.id, { onDelete: "set null" }),
  paidAt: integer("paid_at", { mode: "timestamp_ms" }),
  transactionId: text("transaction_id").references(() => financeTransactions.id, { onDelete: "set null" }),
  notes: text("notes"),
  createdAt,
  updatedAt,
}, (t) => [index("finance_payables_due_idx").on(t.dueDate), index("finance_payables_status_idx").on(t.status)]);

export const financeReceivables = sqliteTable("finance_receivables", {
  id,
  title: text("title").notNull(),
  amountMinor: integer("amount_minor").notNull(),
  expectedDate: text("expected_date").notNull(),
  status: text("status", { enum: ["PENDING", "RECEIVED", "CANCELED"] }).notNull().default("PENDING"),
  recurrence: text("recurrence", { enum: ["NONE", "DAILY", "WEEKLY", "MONTHLY", "YEARLY"] }).notNull().default("NONE"),
  accountId: text("account_id").references(() => financeAccounts.id, { onDelete: "set null" }),
  receivedAt: integer("received_at", { mode: "timestamp_ms" }),
  transactionId: text("transaction_id").references(() => financeTransactions.id, { onDelete: "set null" }),
  notes: text("notes"),
  createdAt,
  updatedAt,
}, (t) => [index("finance_receivables_date_idx").on(t.expectedDate), index("finance_receivables_status_idx").on(t.status)]);

export const financeBudgets = sqliteTable("finance_budgets", {
  id,
  month: text("month").notNull(),
  categoryId: text("category_id").notNull().references(() => financeCategories.id, { onDelete: "cascade" }),
  amountMinor: integer("amount_minor").notNull(),
  createdAt,
  updatedAt,
}, (t) => [uniqueIndex("finance_budgets_month_category_uidx").on(t.month, t.categoryId)]);

export const financePlanning = sqliteTable("finance_planning", {
  id,
  kind: text("kind", { enum: ["GOAL", "RESERVE", "SAVINGS", "PURCHASE", "NET_WORTH"] }).notNull().default("GOAL"),
  title: text("title").notNull(),
  targetAmountMinor: integer("target_amount_minor").notNull(),
  currentAmountMinor: integer("current_amount_minor").notNull().default(0),
  targetDate: text("target_date"),
  notes: text("notes"),
  createdAt,
  updatedAt,
}, (t) => [index("finance_planning_kind_idx").on(t.kind)]);

export const growthProjectSteps = sqliteTable("growth_project_steps", { id, projectId: text("project_id").notNull().references(() => growthProjects.id, { onDelete: "cascade" }), title: text("title").notNull(), done: integer("done", { mode: "boolean" }).notNull().default(false), position: integer("position").notNull().default(0), createdAt }, (t) => [index("growth_project_steps_project_idx").on(t.projectId)]);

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


export const growthTopics = sqliteTable("growth_topics", { id, subjectId: text("subject_id").notNull().references(() => growthSubjects.id, { onDelete: "cascade" }), title: text("title").notNull(), content: text("content"), done: integer("done", { mode: "boolean" }).notNull().default(false), position: integer("position").notNull().default(0), createdAt }, (t) => [index("growth_topics_subject_idx").on(t.subjectId)]);
export const growthReviews = sqliteTable("growth_reviews", { id, subjectId: text("subject_id").notNull().references(() => growthSubjects.id, { onDelete: "cascade" }), topicId: text("topic_id").references(() => growthTopics.id, { onDelete: "set null" }), title: text("title").notNull(), scheduledDate: text("scheduled_date").notNull(), reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }), notes: text("notes"), status: text("status", { enum: ["PENDING", "DONE", "CANCELED"] }).notNull().default("PENDING"), createdAt, updatedAt }, (t) => [index("growth_reviews_date_idx").on(t.scheduledDate), index("growth_reviews_status_idx").on(t.status)]);
export const growthProjectTasks = sqliteTable("growth_project_tasks", { id, projectId: text("project_id").notNull().references(() => growthProjects.id, { onDelete: "cascade" }), title: text("title").notNull(), done: integer("done", { mode: "boolean" }).notNull().default(false), dueDate: text("due_date"), priority: text("priority", { enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"] }).notNull().default("MEDIUM"), position: integer("position").notNull().default(0), createdAt }, (t) => [index("growth_project_tasks_project_idx").on(t.projectId)]);

// Conhecimento transversal em Organização pessoal: links salvos (não mistura com leituras acadêmicas do Growth).
export const savedLinks = sqliteTable("saved_links", {
  id,
  title: text("title").notNull(),
  url: text("url").notNull(),
  description: text("description"),
  category: text("category"),
  tags: text("tags", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  favorite: integer("favorite", { mode: "boolean" }).notNull().default(false),
  archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
  createdAt,
  updatedAt,
}, (t) => [index("saved_links_category_idx").on(t.category), index("saved_links_favorite_idx").on(t.favorite), index("saved_links_url_idx").on(t.url)]);
