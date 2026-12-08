ALTER TABLE `calendar_events` ADD `related_task_id` text;--> statement-breakpoint
ALTER TABLE `personal_habits` ADD `weekdays` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `personal_routines` ADD `weekdays` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `personal_tasks` ADD `due_time` text;--> statement-breakpoint
ALTER TABLE `personal_tasks` ADD `notes` text;--> statement-breakpoint
ALTER TABLE `personal_tasks` ADD `position` integer DEFAULT 0 NOT NULL;