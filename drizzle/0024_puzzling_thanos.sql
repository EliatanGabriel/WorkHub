CREATE TABLE `project_adrs` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`title` text NOT NULL,
	`context` text,
	`decision` text,
	`alternatives` text,
	`rationale` text,
	`consequences` text,
	`decision_date` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `project_adrs_project_idx` ON `project_adrs` (`project_id`);--> statement-breakpoint
CREATE TABLE `project_architectures` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`architecture_type` text,
	`system_organization` text,
	`frontend` text,
	`backend` text,
	`database` text,
	`apis_integrations` text,
	`auth_authorization` text,
	`hosting_infrastructure` text,
	`environments` text,
	`folder_structure` text,
	`folder_structure_notes` text,
	`flow_description` text,
	`important_flows` text,
	`business_rules` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_architectures_project_uidx` ON `project_architectures` (`project_id`);--> statement-breakpoint
CREATE TABLE `project_data_models` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`database_choice` text,
	`entities` text,
	`tables` text,
	`fields` text,
	`data_types` text,
	`relationships` text,
	`integrity_rules` text,
	`notes` text,
	`diagram` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_data_models_project_uidx` ON `project_data_models` (`project_id`);--> statement-breakpoint
CREATE TABLE `project_documents` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`title` text NOT NULL,
	`category` text,
	`content` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `project_documents_project_idx` ON `project_documents` (`project_id`);--> statement-breakpoint
CREATE INDEX `project_documents_category_idx` ON `project_documents` (`category`);--> statement-breakpoint
CREATE TABLE `project_features` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`module_id` text,
	`name` text NOT NULL,
	`description` text,
	`objective` text,
	`priority` text DEFAULT 'MEDIA' NOT NULL,
	`status` text DEFAULT 'NAO_INICIADA' NOT NULL,
	`requirements` text,
	`technical_notes` text,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`module_id`) REFERENCES `project_modules`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `project_features_project_idx` ON `project_features` (`project_id`);--> statement-breakpoint
CREATE INDEX `project_features_module_idx` ON `project_features` (`module_id`);--> statement-breakpoint
CREATE INDEX `project_features_priority_idx` ON `project_features` (`priority`);--> statement-breakpoint
CREATE INDEX `project_features_status_idx` ON `project_features` (`status`);--> statement-breakpoint
CREATE TABLE `project_modules` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `project_modules_project_idx` ON `project_modules` (`project_id`);--> statement-breakpoint
CREATE TABLE `project_stages` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`start_date` integer,
	`end_date` integer,
	`status` text DEFAULT 'PLANEJADA' NOT NULL,
	`priority` text DEFAULT 'MEDIA' NOT NULL,
	`notes` text,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `project_stages_project_idx` ON `project_stages` (`project_id`);--> statement-breakpoint
CREATE INDEX `project_stages_status_idx` ON `project_stages` (`status`);--> statement-breakpoint
CREATE INDEX `project_stages_priority_idx` ON `project_stages` (`priority`);--> statement-breakpoint
CREATE TABLE `project_strategies` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`vision` text,
	`specific_objectives` text,
	`identified_problem` text,
	`proposed_solution` text,
	`target_audience` text,
	`differentiators` text,
	`value_proposition` text,
	`revenue_sources` text,
	`requirements_constraints` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_strategies_project_uidx` ON `project_strategies` (`project_id`);--> statement-breakpoint
CREATE TABLE `project_technologies` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`name` text NOT NULL,
	`category` text,
	`purpose` text,
	`official_url` text,
	`notes` text,
	`status` text DEFAULT 'PLANNED' NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `project_technologies_project_idx` ON `project_technologies` (`project_id`);--> statement-breakpoint
CREATE INDEX `project_technologies_category_idx` ON `project_technologies` (`category`);--> statement-breakpoint
CREATE INDEX `project_technologies_status_idx` ON `project_technologies` (`status`);--> statement-breakpoint
ALTER TABLE `projects` ADD `problem` text;--> statement-breakpoint
ALTER TABLE `projects` ADD `main_objective` text;--> statement-breakpoint
ALTER TABLE `projects` ADD `target_audience` text;--> statement-breakpoint
ALTER TABLE `projects` ADD `project_type` text;--> statement-breakpoint
ALTER TABLE `projects` ADD `business_model` text;