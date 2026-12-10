CREATE TABLE `bug_comments` (
	`id` text PRIMARY KEY NOT NULL,
	`bug_id` text NOT NULL,
	`author_name` text DEFAULT 'Eliatan' NOT NULL,
	`content` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`bug_id`) REFERENCES `demands`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `bug_comments_bug_idx` ON `bug_comments` (`bug_id`);--> statement-breakpoint
CREATE TABLE `bug_details` (
	`demand_id` text PRIMARY KEY NOT NULL,
	`status` text DEFAULT 'ABERTO' NOT NULL,
	`module` text,
	`steps_to_reproduce` text,
	`expected_result` text,
	`actual_result` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`demand_id`) REFERENCES `demands`(`id`) ON UPDATE no action ON DELETE cascade
);
