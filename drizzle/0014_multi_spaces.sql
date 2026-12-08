CREATE TABLE `space_settings` (
	`space_id` text NOT NULL,
	`key` text NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	PRIMARY KEY(`space_id`, `key`)
);
--> statement-breakpoint
CREATE TABLE `finance_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text DEFAULT 'BANK' NOT NULL,
	`initial_balance_minor` integer DEFAULT 0 NOT NULL,
	`currency` text DEFAULT 'BRL' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_accounts_kind_idx` ON `finance_accounts` (`kind`);--> statement-breakpoint
CREATE TABLE `finance_budgets` (
	`id` text PRIMARY KEY NOT NULL,
	`month` text NOT NULL,
	`category_id` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `finance_categories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `finance_budgets_month_category_uidx` ON `finance_budgets` (`month`,`category_id`);--> statement-breakpoint
CREATE TABLE `finance_card_installments` (
	`id` text PRIMARY KEY NOT NULL,
	`purchase_id` text NOT NULL,
	`card_id` text NOT NULL,
	`installment_number` integer NOT NULL,
	`amount_minor` integer NOT NULL,
	`due_date` text NOT NULL,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`paid_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`purchase_id`) REFERENCES `finance_card_purchases`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`card_id`) REFERENCES `finance_cards`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `finance_card_installments_purchase_number_uidx` ON `finance_card_installments` (`purchase_id`,`installment_number`);--> statement-breakpoint
CREATE INDEX `finance_card_installments_due_idx` ON `finance_card_installments` (`due_date`);--> statement-breakpoint
CREATE TABLE `finance_card_purchases` (
	`id` text PRIMARY KEY NOT NULL,
	`card_id` text NOT NULL,
	`description` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`purchased_on` text NOT NULL,
	`category_id` text,
	`subcategory_id` text,
	`installment_count` integer DEFAULT 1 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`card_id`) REFERENCES `finance_cards`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`category_id`) REFERENCES `finance_categories`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`subcategory_id`) REFERENCES `finance_subcategories`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `finance_card_purchases_card_idx` ON `finance_card_purchases` (`card_id`);--> statement-breakpoint
CREATE INDEX `finance_card_purchases_date_idx` ON `finance_card_purchases` (`purchased_on`);--> statement-breakpoint
CREATE TABLE `finance_cards` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`account_id` text,
	`limit_minor` integer DEFAULT 0 NOT NULL,
	`closing_day` integer DEFAULT 1 NOT NULL,
	`due_day` integer DEFAULT 10 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `finance_accounts`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `finance_cards_account_idx` ON `finance_cards` (`account_id`);--> statement-breakpoint
CREATE TABLE `finance_categories` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text DEFAULT 'EXPENSE' NOT NULL,
	`color` text DEFAULT '#f4511e' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `finance_categories_name_kind_uidx` ON `finance_categories` (`name`,`kind`);--> statement-breakpoint
CREATE TABLE `finance_payables` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`due_date` text NOT NULL,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`recurrence` text DEFAULT 'NONE' NOT NULL,
	`category_id` text,
	`account_id` text,
	`paid_at` integer,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `finance_categories`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`account_id`) REFERENCES `finance_accounts`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `finance_payables_due_idx` ON `finance_payables` (`due_date`);--> statement-breakpoint
CREATE INDEX `finance_payables_status_idx` ON `finance_payables` (`status`);--> statement-breakpoint
CREATE TABLE `finance_planning` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text DEFAULT 'GOAL' NOT NULL,
	`title` text NOT NULL,
	`target_amount_minor` integer NOT NULL,
	`current_amount_minor` integer DEFAULT 0 NOT NULL,
	`target_date` text,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_planning_kind_idx` ON `finance_planning` (`kind`);--> statement-breakpoint
CREATE TABLE `finance_receivables` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`expected_date` text NOT NULL,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`recurrence` text DEFAULT 'NONE' NOT NULL,
	`account_id` text,
	`received_at` integer,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `finance_accounts`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `finance_receivables_date_idx` ON `finance_receivables` (`expected_date`);--> statement-breakpoint
CREATE INDEX `finance_receivables_status_idx` ON `finance_receivables` (`status`);--> statement-breakpoint
CREATE TABLE `finance_subcategories` (
	`id` text PRIMARY KEY NOT NULL,
	`category_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `finance_categories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `finance_subcategories_category_name_uidx` ON `finance_subcategories` (`category_id`,`name`);--> statement-breakpoint
CREATE TABLE `finance_transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`description` text NOT NULL,
	`occurred_on` text NOT NULL,
	`category_id` text,
	`subcategory_id` text,
	`account_id` text NOT NULL,
	`to_account_id` text,
	`payment_method` text,
	`notes` text,
	`recurrence` text DEFAULT 'NONE' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `finance_categories`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`subcategory_id`) REFERENCES `finance_subcategories`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`account_id`) REFERENCES `finance_accounts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`to_account_id`) REFERENCES `finance_accounts`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `finance_transactions_date_idx` ON `finance_transactions` (`occurred_on`);--> statement-breakpoint
CREATE INDEX `finance_transactions_type_idx` ON `finance_transactions` (`type`);--> statement-breakpoint
CREATE INDEX `finance_transactions_account_idx` ON `finance_transactions` (`account_id`);--> statement-breakpoint
CREATE INDEX `finance_transactions_category_idx` ON `finance_transactions` (`category_id`);--> statement-breakpoint
CREATE TABLE `growth_goal_history` (
	`id` text PRIMARY KEY NOT NULL,
	`goal_id` text NOT NULL,
	`from_value` integer NOT NULL,
	`to_value` integer NOT NULL,
	`note` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`goal_id`) REFERENCES `growth_goals`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `growth_goal_history_goal_idx` ON `growth_goal_history` (`goal_id`);--> statement-breakpoint
CREATE TABLE `growth_goals` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`horizon` text DEFAULT 'MEDIUM' NOT NULL,
	`category` text,
	`measurable` integer DEFAULT true NOT NULL,
	`current_value` integer DEFAULT 0 NOT NULL,
	`target_value` integer DEFAULT 100 NOT NULL,
	`unit` text,
	`start_date` text,
	`due_date` text,
	`status` text DEFAULT 'ACTIVE' NOT NULL,
	`completed_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `growth_goals_status_idx` ON `growth_goals` (`status`);--> statement-breakpoint
CREATE INDEX `growth_goals_horizon_idx` ON `growth_goals` (`horizon`);--> statement-breakpoint
CREATE INDEX `growth_goals_due_idx` ON `growth_goals` (`due_date`);--> statement-breakpoint
CREATE TABLE `growth_journal` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`title` text,
	`content` text NOT NULL,
	`private` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `growth_journal_date_idx` ON `growth_journal` (`date`);--> statement-breakpoint
CREATE TABLE `growth_projects` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`objective` text,
	`status` text DEFAULT 'ACTIVE' NOT NULL,
	`start_date` text,
	`due_date` text,
	`progress` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `growth_projects_status_idx` ON `growth_projects` (`status`);--> statement-breakpoint
CREATE TABLE `growth_readings` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`author` text,
	`kind` text DEFAULT 'BOOK' NOT NULL,
	`status` text DEFAULT 'TO_READ' NOT NULL,
	`progress` integer DEFAULT 0 NOT NULL,
	`category` text,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `growth_readings_status_idx` ON `growth_readings` (`status`);--> statement-breakpoint
CREATE TABLE `growth_skill_history` (
	`id` text PRIMARY KEY NOT NULL,
	`skill_id` text NOT NULL,
	`from_level` integer NOT NULL,
	`to_level` integer NOT NULL,
	`note` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`skill_id`) REFERENCES `growth_skills`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `growth_skill_history_skill_idx` ON `growth_skill_history` (`skill_id`);--> statement-breakpoint
CREATE TABLE `growth_skills` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`current_level` integer DEFAULT 1 NOT NULL,
	`desired_level` integer DEFAULT 5 NOT NULL,
	`plan` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `growth_skills_name_uidx` ON `growth_skills` (`name`);--> statement-breakpoint
CREATE TABLE `growth_steps` (
	`id` text PRIMARY KEY NOT NULL,
	`goal_id` text NOT NULL,
	`title` text NOT NULL,
	`done` integer DEFAULT false NOT NULL,
	`due_date` text,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`goal_id`) REFERENCES `growth_goals`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `growth_steps_goal_idx` ON `growth_steps` (`goal_id`);--> statement-breakpoint
CREATE TABLE `growth_study_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`subject_id` text NOT NULL,
	`title` text NOT NULL,
	`scheduled_date` text NOT NULL,
	`duration_minutes` integer DEFAULT 30 NOT NULL,
	`done` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`subject_id`) REFERENCES `growth_subjects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `growth_study_plans_date_idx` ON `growth_study_plans` (`scheduled_date`);--> statement-breakpoint
CREATE TABLE `growth_study_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`subject_id` text NOT NULL,
	`date` text NOT NULL,
	`duration_minutes` integer NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`subject_id`) REFERENCES `growth_subjects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `growth_study_sessions_subject_idx` ON `growth_study_sessions` (`subject_id`);--> statement-breakpoint
CREATE INDEX `growth_study_sessions_date_idx` ON `growth_study_sessions` (`date`);--> statement-breakpoint
CREATE TABLE `growth_subjects` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`category` text,
	`color` text DEFAULT '#8e24aa' NOT NULL,
	`target_hours` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `growth_subjects_name_uidx` ON `growth_subjects` (`name`);--> statement-breakpoint
CREATE TABLE `personal_categories` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`color` text DEFAULT '#33b679' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `personal_categories_name_uidx` ON `personal_categories` (`name`);--> statement-breakpoint
CREATE TABLE `personal_habit_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`habit_id` text NOT NULL,
	`date` text NOT NULL,
	`value` integer DEFAULT 1 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`habit_id`) REFERENCES `personal_habits`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `personal_habit_entries_day_uidx` ON `personal_habit_entries` (`habit_id`,`date`);--> statement-breakpoint
CREATE TABLE `personal_habits` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`frequency` text DEFAULT 'DAILY' NOT NULL,
	`target_days` integer DEFAULT 1 NOT NULL,
	`category` text,
	`start_date` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `personal_habits_active_idx` ON `personal_habits` (`active`);--> statement-breakpoint
CREATE TABLE `personal_notes` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`content` text DEFAULT '' NOT NULL,
	`category` text,
	`favorite` integer DEFAULT false NOT NULL,
	`archived` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `personal_notes_category_idx` ON `personal_notes` (`category`);--> statement-breakpoint
CREATE INDEX `personal_notes_favorite_idx` ON `personal_notes` (`favorite`);--> statement-breakpoint
CREATE INDEX `personal_notes_archived_idx` ON `personal_notes` (`archived`);--> statement-breakpoint
CREATE TABLE `personal_routine_checks` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`date` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`item_id`) REFERENCES `personal_routine_items`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `personal_routine_checks_day_uidx` ON `personal_routine_checks` (`item_id`,`date`);--> statement-breakpoint
CREATE TABLE `personal_routine_items` (
	`id` text PRIMARY KEY NOT NULL,
	`routine_id` text NOT NULL,
	`title` text NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`routine_id`) REFERENCES `personal_routines`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `personal_routine_items_routine_idx` ON `personal_routine_items` (`routine_id`);--> statement-breakpoint
CREATE TABLE `personal_routines` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`frequency` text DEFAULT 'DAILY' NOT NULL,
	`time_of_day` text,
	`active` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `personal_routines_active_idx` ON `personal_routines` (`active`);--> statement-breakpoint
CREATE TABLE `personal_subtasks` (
	`id` text PRIMARY KEY NOT NULL,
	`task_id` text NOT NULL,
	`title` text NOT NULL,
	`done` integer DEFAULT false NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`task_id`) REFERENCES `personal_tasks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `personal_subtasks_task_idx` ON `personal_subtasks` (`task_id`);--> statement-breakpoint
CREATE TABLE `personal_tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`category_id` text,
	`priority` text DEFAULT 'MEDIUM' NOT NULL,
	`status` text DEFAULT 'TODO' NOT NULL,
	`due_date` text,
	`recurrence` text DEFAULT 'NONE' NOT NULL,
	`completed_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `personal_categories`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `personal_tasks_status_idx` ON `personal_tasks` (`status`);--> statement-breakpoint
CREATE INDEX `personal_tasks_due_idx` ON `personal_tasks` (`due_date`);--> statement-breakpoint
CREATE INDEX `personal_tasks_category_idx` ON `personal_tasks` (`category_id`);