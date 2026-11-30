CREATE TABLE `bug_history` (
	`id` text PRIMARY KEY NOT NULL,
	`demand_id` text NOT NULL,
	`action` text NOT NULL,
	`from_status` text,
	`to_status` text,
	`note` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`demand_id`) REFERENCES `demands`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `bug_history_demand_idx` ON `bug_history` (`demand_id`);--> statement-breakpoint
CREATE TABLE `goal_history` (
	`id` text PRIMARY KEY NOT NULL,
	`goal_id` text NOT NULL,
	`from_value` integer NOT NULL,
	`to_value` integer NOT NULL,
	`note` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`goal_id`) REFERENCES `goals`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `goal_history_goal_idx` ON `goal_history` (`goal_id`);--> statement-breakpoint
CREATE TABLE `goals` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`scope` text DEFAULT 'PERSONAL' NOT NULL,
	`project_id` text,
	`unit` text DEFAULT '%' NOT NULL,
	`target_value` integer DEFAULT 100 NOT NULL,
	`current_value` integer DEFAULT 0 NOT NULL,
	`due_date` integer,
	`status` text DEFAULT 'ACTIVE' NOT NULL,
	`completed_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `goals_status_idx` ON `goals` (`status`);--> statement-breakpoint
CREATE INDEX `goals_project_idx` ON `goals` (`project_id`);--> statement-breakpoint
CREATE TABLE `inbox_items` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text DEFAULT 'NOTE' NOT NULL,
	`title` text NOT NULL,
	`content` text,
	`status` text DEFAULT 'NEW' NOT NULL,
	`project_id` text,
	`converted_entity_type` text,
	`converted_entity_id` text,
	`due_date` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `inbox_items_status_idx` ON `inbox_items` (`status`);--> statement-breakpoint
CREATE INDEX `inbox_items_created_idx` ON `inbox_items` (`created_at`);--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`title` text NOT NULL,
	`message` text,
	`entity_type` text,
	`entity_id` text,
	`link` text,
	`dedupe_key` text NOT NULL,
	`is_read` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`read_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_dedupe_uidx` ON `notifications` (`dedupe_key`);--> statement-breakpoint
CREATE INDEX `notifications_read_idx` ON `notifications` (`is_read`);--> statement-breakpoint
CREATE INDEX `notifications_created_idx` ON `notifications` (`created_at`);--> statement-breakpoint
CREATE TABLE `release_checklists` (
	`id` text PRIMARY KEY NOT NULL,
	`version_id` text NOT NULL,
	`title` text NOT NULL,
	`done` integer DEFAULT false NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`version_id`) REFERENCES `project_versions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `release_checklists_version_idx` ON `release_checklists` (`version_id`);--> statement-breakpoint
CREATE TABLE `task_occurrences` (
	`id` text PRIMARY KEY NOT NULL,
	`recurrence_id` text NOT NULL,
	`task_id` text NOT NULL,
	`occurrence_date` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`recurrence_id`) REFERENCES `task_recurrences`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `task_occurrences_uidx` ON `task_occurrences` (`recurrence_id`,`occurrence_date`);--> statement-breakpoint
CREATE INDEX `task_occurrences_task_idx` ON `task_occurrences` (`task_id`);--> statement-breakpoint
CREATE TABLE `task_recurrences` (
	`id` text PRIMARY KEY NOT NULL,
	`task_id` text NOT NULL,
	`frequency` text DEFAULT 'DAILY' NOT NULL,
	`interval_count` integer DEFAULT 1 NOT NULL,
	`weekdays` text DEFAULT '[]' NOT NULL,
	`month_day` integer,
	`custom_days` text DEFAULT '[]' NOT NULL,
	`start_date` integer NOT NULL,
	`end_date` integer,
	`next_run_date` integer,
	`last_generated_date` integer,
	`active` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `task_recurrences_task_uidx` ON `task_recurrences` (`task_id`);--> statement-breakpoint
CREATE INDEX `task_recurrences_next_idx` ON `task_recurrences` (`next_run_date`);--> statement-breakpoint
CREATE TABLE `templates` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`payload` text DEFAULT '{}' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `templates_kind_idx` ON `templates` (`kind`);--> statement-breakpoint
CREATE TABLE `time_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`task_id` text,
	`project_id` text,
	`demand_id` text,
	`description` text,
	`started_at` integer NOT NULL,
	`ended_at` integer NOT NULL,
	`duration_minutes` integer NOT NULL,
	`source` text DEFAULT 'MANUAL' NOT NULL,
	`timer_id` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`demand_id`) REFERENCES `demands`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `time_entries_task_idx` ON `time_entries` (`task_id`);--> statement-breakpoint
CREATE INDEX `time_entries_project_idx` ON `time_entries` (`project_id`);--> statement-breakpoint
CREATE INDEX `time_entries_started_idx` ON `time_entries` (`started_at`);--> statement-breakpoint
CREATE TABLE `time_timers` (
	`id` text PRIMARY KEY NOT NULL,
	`task_id` text,
	`project_id` text,
	`status` text DEFAULT 'RUNNING' NOT NULL,
	`description` text,
	`started_at` integer NOT NULL,
	`paused_at` integer,
	`accumulated_minutes` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `time_timers_status_idx` ON `time_timers` (`status`);--> statement-breakpoint
CREATE TABLE `workflow_stages` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text,
	`entity_type` text DEFAULT 'DEMAND' NOT NULL,
	`name` text NOT NULL,
	`color` text DEFAULT '#64748b' NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`is_final` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `workflow_stages_project_idx` ON `workflow_stages` (`project_id`);--> statement-breakpoint
ALTER TABLE `project_versions` ADD `number` text;--> statement-breakpoint
ALTER TABLE `project_versions` ADD `status` text DEFAULT 'PLANNED' NOT NULL;--> statement-breakpoint
ALTER TABLE `project_versions` ADD `target_date` integer;--> statement-breakpoint
ALTER TABLE `project_versions` ADD `released_at` integer;--> statement-breakpoint
ALTER TABLE `project_versions` ADD `changelog` text;--> statement-breakpoint
ALTER TABLE `project_versions` ADD `updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL;--> statement-breakpoint
ALTER TABLE `demands` ADD `severity` text;--> statement-breakpoint
ALTER TABLE `demands` ADD `version_id` text REFERENCES project_versions(id);--> statement-breakpoint
ALTER TABLE `demands` ADD `resolved_at` integer;--> statement-breakpoint
ALTER TABLE `demands` ADD `reopened_count` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `demands` ADD `resolution_notes` text;--> statement-breakpoint
CREATE INDEX `activity_logs_created_idx` ON `activity_logs` (`created_at`);--> statement-breakpoint
CREATE INDEX `activity_logs_entity_idx` ON `activity_logs` (`entity_type`,`entity_id`);