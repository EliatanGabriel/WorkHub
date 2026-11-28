CREATE TABLE `storage_operations` (
	`id` text PRIMARY KEY NOT NULL,
	`operation_type` text NOT NULL,
	`status` text NOT NULL,
	`attachment_id` text,
	`entity_type` text,
	`entity_id` text,
	`storage_path` text NOT NULL,
	`provider` text NOT NULL,
	`error_message` text,
	`details` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`completed_at` integer
);
--> statement-breakpoint
CREATE INDEX `storage_operations_status_idx` ON `storage_operations` (`status`);--> statement-breakpoint
CREATE INDEX `storage_operations_attachment_idx` ON `storage_operations` (`attachment_id`);--> statement-breakpoint
CREATE INDEX `storage_operations_storage_path_idx` ON `storage_operations` (`storage_path`);