CREATE TABLE `milestones` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`name` text NOT NULL,
	`goal` text,
	`kind` text DEFAULT 'MILESTONE' NOT NULL,
	`status` text DEFAULT 'PLANEJADA' NOT NULL,
	`start_date` integer,
	`end_date` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `milestones_project_idx` ON `milestones` (`project_id`);--> statement-breakpoint
CREATE INDEX `milestones_status_idx` ON `milestones` (`status`);--> statement-breakpoint
CREATE TABLE `qa_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`plan_id` text NOT NULL,
	`suite_id` text,
	`project_version_id` text,
	`name` text NOT NULL,
	`status` text DEFAULT 'EM_ANDAMENTO' NOT NULL,
	`environment` text,
	`platform` text DEFAULT 'WEB' NOT NULL,
	`tested_version` text,
	`git_branch` text,
	`total_cases` integer DEFAULT 0 NOT NULL,
	`executed_cases` integer DEFAULT 0 NOT NULL,
	`started_at` integer,
	`finished_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`plan_id`) REFERENCES `qa_plans`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`suite_id`) REFERENCES `qa_suites`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`project_version_id`) REFERENCES `project_versions`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `qa_runs_project_idx` ON `qa_runs` (`project_id`);--> statement-breakpoint
CREATE INDEX `qa_runs_plan_idx` ON `qa_runs` (`plan_id`);--> statement-breakpoint
CREATE INDEX `qa_runs_suite_idx` ON `qa_runs` (`suite_id`);--> statement-breakpoint
CREATE INDEX `qa_runs_status_idx` ON `qa_runs` (`status`);--> statement-breakpoint
CREATE TABLE `task_dependencies` (
	`id` text PRIMARY KEY NOT NULL,
	`from_task_id` text NOT NULL,
	`to_task_id` text NOT NULL,
	`type` text DEFAULT 'FINISH_TO_START' NOT NULL,
	`lag_days` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`from_task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`to_task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `task_dependencies_from_idx` ON `task_dependencies` (`from_task_id`);--> statement-breakpoint
CREATE INDEX `task_dependencies_to_idx` ON `task_dependencies` (`to_task_id`);--> statement-breakpoint
CREATE TABLE `automation_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`automation_id` text NOT NULL,
	`trigger` text NOT NULL,
	`status` text NOT NULL,
	`started_at` integer NOT NULL,
	`finished_at` integer NOT NULL,
	`items_affected` integer DEFAULT 0 NOT NULL,
	`summary` text DEFAULT '{}' NOT NULL,
	`error` text,
	`dedupe_key` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`automation_id`) REFERENCES `automations`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `automation_runs_automation_idx` ON `automation_runs` (`automation_id`);--> statement-breakpoint
CREATE INDEX `automation_runs_created_idx` ON `automation_runs` (`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `automation_runs_dedupe_uidx` ON `automation_runs` (`dedupe_key`);--> statement-breakpoint
CREATE TABLE `automations` (
	`id` text PRIMARY KEY NOT NULL,
	`key` text NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`trigger` text DEFAULT 'SCHEDULE' NOT NULL,
	`enabled` integer DEFAULT false NOT NULL,
	`interval_minutes` integer DEFAULT 60 NOT NULL,
	`config` text DEFAULT '{}' NOT NULL,
	`next_run_at` integer,
	`last_run_at` integer,
	`last_status` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `automations_key_unique` ON `automations` (`key`);--> statement-breakpoint
CREATE INDEX `automations_enabled_idx` ON `automations` (`enabled`);--> statement-breakpoint
CREATE INDEX `automations_trigger_idx` ON `automations` (`trigger`);--> statement-breakpoint
CREATE INDEX `automations_next_run_idx` ON `automations` (`next_run_at`);--> statement-breakpoint
ALTER TABLE `demands` ADD `assignee_id` text REFERENCES users(id);--> statement-breakpoint
ALTER TABLE `demands` ADD `milestone_id` text REFERENCES milestones(id);--> statement-breakpoint
CREATE INDEX `demands_assignee_idx` ON `demands` (`assignee_id`);--> statement-breakpoint
CREATE INDEX `demands_milestone_idx` ON `demands` (`milestone_id`);--> statement-breakpoint
ALTER TABLE `qa_cases` ADD `demand_id` text REFERENCES demands(id);--> statement-breakpoint
ALTER TABLE `qa_cases` ADD `acceptance_criteria` text;--> statement-breakpoint
ALTER TABLE `qa_cases` ADD `checklist` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
CREATE INDEX `qa_cases_demand_idx` ON `qa_cases` (`demand_id`);--> statement-breakpoint
ALTER TABLE `qa_executions` ADD `run_id` text REFERENCES qa_runs(id);--> statement-breakpoint
ALTER TABLE `qa_executions` ADD `project_version_id` text REFERENCES project_versions(id);--> statement-breakpoint
ALTER TABLE `qa_executions` ADD `checklist_result` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `qa_executions` ADD `is_retest` integer DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX `qa_executions_run_idx` ON `qa_executions` (`run_id`);--> statement-breakpoint
CREATE INDEX `qa_executions_version_idx` ON `qa_executions` (`project_version_id`);--> statement-breakpoint
CREATE INDEX `qa_executions_demand_idx` ON `qa_executions` (`demand_id`);--> statement-breakpoint
ALTER TABLE `tasks` ADD `demand_id` text REFERENCES demands(id);--> statement-breakpoint
ALTER TABLE `tasks` ADD `milestone_id` text REFERENCES milestones(id);--> statement-breakpoint
ALTER TABLE `tasks` ADD `assignee_id` text REFERENCES users(id);--> statement-breakpoint
ALTER TABLE `tasks` ADD `parent_task_id` text REFERENCES tasks(id);--> statement-breakpoint
CREATE INDEX `tasks_demand_idx` ON `tasks` (`demand_id`);--> statement-breakpoint
CREATE INDEX `tasks_milestone_idx` ON `tasks` (`milestone_id`);--> statement-breakpoint
CREATE INDEX `tasks_assignee_idx` ON `tasks` (`assignee_id`);--> statement-breakpoint
CREATE INDEX `tasks_parent_idx` ON `tasks` (`parent_task_id`);