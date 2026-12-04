ALTER TABLE `projects` ADD `link1` text;--> statement-breakpoint
UPDATE `projects` SET `link1` = `repository_url` WHERE `repository_url` IS NOT NULL;--> statement-breakpoint
ALTER TABLE `projects` ADD `link2` text;--> statement-breakpoint
ALTER TABLE `projects` ADD `link3` text;--> statement-breakpoint
ALTER TABLE `projects` DROP COLUMN `progress`;--> statement-breakpoint
ALTER TABLE `projects` DROP COLUMN `repository_url`;