ALTER TABLE `growth_readings` ADD `skill_id` text REFERENCES growth_skills(id);--> statement-breakpoint
CREATE INDEX `growth_readings_skill_idx` ON `growth_readings` (`skill_id`);