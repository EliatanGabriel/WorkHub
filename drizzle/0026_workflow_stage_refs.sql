ALTER TABLE `demands` ADD `workflow_stage_id` text REFERENCES workflow_stages(id);--> statement-breakpoint
CREATE INDEX `demands_workflow_stage_idx` ON `demands` (`workflow_stage_id`);--> statement-breakpoint
ALTER TABLE `tasks` ADD `workflow_stage_id` text REFERENCES workflow_stages(id);--> statement-breakpoint
CREATE INDEX `tasks_workflow_stage_idx` ON `tasks` (`workflow_stage_id`);