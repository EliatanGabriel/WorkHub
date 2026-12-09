CREATE TABLE `activity_reports` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`category` text DEFAULT 'Outros' NOT NULL,
	`activity_date` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `activity_reports_activity_date_idx` ON `activity_reports` (`activity_date`);--> statement-breakpoint
CREATE INDEX `activity_reports_category_idx` ON `activity_reports` (`category`);