CREATE INDEX `project_versions_project_idx` ON `project_versions` (`project_id`);--> statement-breakpoint
CREATE INDEX `projects_status_idx` ON `projects` (`status`);--> statement-breakpoint
CREATE INDEX `projects_updated_idx` ON `projects` (`updated_at`);--> statement-breakpoint
CREATE INDEX `demands_type_idx` ON `demands` (`type`);--> statement-breakpoint
CREATE INDEX `demands_due_date_idx` ON `demands` (`due_date`);--> statement-breakpoint
CREATE INDEX `attachments_storage_path_idx` ON `attachments` (`storage_path`);--> statement-breakpoint
CREATE INDEX `qa_cases_priority_idx` ON `qa_cases` (`priority`);--> statement-breakpoint
CREATE INDEX `qa_cases_status_idx` ON `qa_cases` (`status`);