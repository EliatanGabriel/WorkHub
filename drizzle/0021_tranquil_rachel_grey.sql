CREATE TABLE `saved_links` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`url` text NOT NULL,
	`description` text,
	`category` text,
	`tags` text DEFAULT '[]' NOT NULL,
	`favorite` integer DEFAULT false NOT NULL,
	`archived_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `saved_links_category_idx` ON `saved_links` (`category`);--> statement-breakpoint
CREATE INDEX `saved_links_favorite_idx` ON `saved_links` (`favorite`);--> statement-breakpoint
CREATE INDEX `saved_links_url_idx` ON `saved_links` (`url`);