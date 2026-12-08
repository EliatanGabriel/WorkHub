CREATE TABLE `calendar_calendars` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`color` text DEFAULT '#1a73e8' NOT NULL,
	`visible` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `calendar_event_exceptions` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`original_start_at` integer NOT NULL,
	`cancelled` integer DEFAULT true NOT NULL,
	`override_event_id` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `calendar_events`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `calendar_event_exceptions_occurrence_uidx` ON `calendar_event_exceptions` (`event_id`,`original_start_at`);--> statement-breakpoint
CREATE INDEX `calendar_event_exceptions_event_idx` ON `calendar_event_exceptions` (`event_id`);--> statement-breakpoint
CREATE TABLE `calendar_reminder_sends` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`occurrence_start_at` integer NOT NULL,
	`minutes_before` integer NOT NULL,
	`sent_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `calendar_reminder_sends_uidx` ON `calendar_reminder_sends` (`event_id`,`occurrence_start_at`,`minutes_before`);--> statement-breakpoint
CREATE INDEX `calendar_reminder_sends_sent_idx` ON `calendar_reminder_sends` (`sent_at`);--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `all_day` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `time_zone` text DEFAULT 'America/Sao_Paulo' NOT NULL;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `location` text;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `calendar_id` text REFERENCES calendar_calendars(id) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `color` text;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `recurrence` text;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `reminders` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `participants` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `recurrence_override_of` text;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `recurrence_original_start_at` integer;--> statement-breakpoint
CREATE INDEX `calendar_events_calendar_idx` ON `calendar_events` (`calendar_id`);--> statement-breakpoint
CREATE INDEX `calendar_events_recurrence_idx` ON `calendar_events` (`recurrence_override_of`);