CREATE TABLE `growth_project_tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`title` text NOT NULL,
	`done` integer DEFAULT false NOT NULL,
	`due_date` text,
	`priority` text DEFAULT 'MEDIUM' NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `growth_projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `growth_project_tasks_project_idx` ON `growth_project_tasks` (`project_id`);--> statement-breakpoint
CREATE TABLE `growth_reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`subject_id` text NOT NULL,
	`topic_id` text,
	`title` text NOT NULL,
	`scheduled_date` text NOT NULL,
	`reviewed_at` integer,
	`notes` text,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`subject_id`) REFERENCES `growth_subjects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`topic_id`) REFERENCES `growth_topics`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `growth_reviews_date_idx` ON `growth_reviews` (`scheduled_date`);--> statement-breakpoint
CREATE INDEX `growth_reviews_status_idx` ON `growth_reviews` (`status`);--> statement-breakpoint
CREATE TABLE `growth_topics` (
	`id` text PRIMARY KEY NOT NULL,
	`subject_id` text NOT NULL,
	`title` text NOT NULL,
	`content` text,
	`done` integer DEFAULT false NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`subject_id`) REFERENCES `growth_subjects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `growth_topics_subject_idx` ON `growth_topics` (`subject_id`);--> statement-breakpoint
ALTER TABLE `growth_journal` ADD `category` text;--> statement-breakpoint
ALTER TABLE `growth_journal` ADD `favorite` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `growth_projects` ADD `category` text;--> statement-breakpoint
ALTER TABLE `growth_projects` ADD `goal_id` text REFERENCES growth_goals(id);--> statement-breakpoint
ALTER TABLE `growth_projects` ADD `priority` text DEFAULT 'MEDIUM' NOT NULL;--> statement-breakpoint
CREATE INDEX `growth_projects_goal_idx` ON `growth_projects` (`goal_id`);--> statement-breakpoint
ALTER TABLE `growth_readings` ADD `link` text;--> statement-breakpoint
ALTER TABLE `growth_readings` ADD `description` text;--> statement-breakpoint
ALTER TABLE `growth_readings` ADD `rating` integer;--> statement-breakpoint
ALTER TABLE `growth_skills` ADD `category` text;--> statement-breakpoint
ALTER TABLE `growth_skills` ADD `objective` text;--> statement-breakpoint
ALTER TABLE `growth_skills` ADD `due_date` text;