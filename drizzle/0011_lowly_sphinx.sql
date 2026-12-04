CREATE TABLE `project_ideas` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`content` text DEFAULT '' NOT NULL,
	`project_id` text,
	`status` text DEFAULT 'NOVA' NOT NULL,
	`priority` text DEFAULT 'MEDIA' NOT NULL,
	`tags` text DEFAULT '[]' NOT NULL,
	`is_favorite` integer DEFAULT false NOT NULL,
	`archived_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `project_ideas_project_idx` ON `project_ideas` (`project_id`);--> statement-breakpoint
CREATE INDEX `project_ideas_status_idx` ON `project_ideas` (`status`);--> statement-breakpoint
CREATE INDEX `project_ideas_favorite_idx` ON `project_ideas` (`is_favorite`);