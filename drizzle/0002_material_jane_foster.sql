CREATE TABLE `qa_cases` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`project_id` text NOT NULL,
	`plan_id` text NOT NULL,
	`suite_id` text,
	`preconditions` text,
	`steps` text DEFAULT '[]' NOT NULL,
	`expected_result` text,
	`priority` text DEFAULT 'MEDIA' NOT NULL,
	`category` text,
	`status` text DEFAULT 'ATIVO' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`plan_id`) REFERENCES `qa_plans`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`suite_id`) REFERENCES `qa_suites`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `qa_cases_code_uidx` ON `qa_cases` (`code`);--> statement-breakpoint
CREATE INDEX `qa_cases_project_idx` ON `qa_cases` (`project_id`);--> statement-breakpoint
CREATE INDEX `qa_cases_plan_idx` ON `qa_cases` (`plan_id`);--> statement-breakpoint
CREATE INDEX `qa_cases_suite_idx` ON `qa_cases` (`suite_id`);--> statement-breakpoint
CREATE TABLE `qa_executions` (
	`id` text PRIMARY KEY NOT NULL,
	`case_id` text NOT NULL,
	`plan_id` text NOT NULL,
	`suite_id` text,
	`executed_at` integer NOT NULL,
	`tested_version` text,
	`git_branch` text,
	`environment` text,
	`platform` text DEFAULT 'WEB' NOT NULL,
	`observations` text,
	`result` text NOT NULL,
	`demand_id` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`case_id`) REFERENCES `qa_cases`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`plan_id`) REFERENCES `qa_plans`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`suite_id`) REFERENCES `qa_suites`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`demand_id`) REFERENCES `demands`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `qa_executions_case_idx` ON `qa_executions` (`case_id`);--> statement-breakpoint
CREATE INDEX `qa_executions_plan_idx` ON `qa_executions` (`plan_id`);--> statement-breakpoint
CREATE INDEX `qa_executions_result_idx` ON `qa_executions` (`result`);--> statement-breakpoint
CREATE INDEX `qa_executions_executed_idx` ON `qa_executions` (`executed_at`);--> statement-breakpoint
CREATE TABLE `qa_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`objective` text,
	`scope` text,
	`preconditions` text,
	`status` text DEFAULT 'RASCUNHO' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `qa_plans_project_idx` ON `qa_plans` (`project_id`);--> statement-breakpoint
CREATE INDEX `qa_plans_status_idx` ON `qa_plans` (`status`);--> statement-breakpoint
CREATE TABLE `qa_suites` (
	`id` text PRIMARY KEY NOT NULL,
	`plan_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`plan_id`) REFERENCES `qa_plans`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `qa_suites_plan_idx` ON `qa_suites` (`plan_id`);