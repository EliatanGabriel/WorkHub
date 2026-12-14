DELETE FROM `calendar_events` WHERE `calendar_id` = 'calendar-personal-life';--> statement-breakpoint
DELETE FROM `calendar_calendars` WHERE `id` = 'calendar-personal-life';--> statement-breakpoint
DELETE FROM `space_settings` WHERE `space_id` IN ('personal', 'finance');--> statement-breakpoint
UPDATE `calendar_calendars` SET `name` = 'Trabalho' WHERE `id` = 'calendar-personal';--> statement-breakpoint
DROP TABLE `finance_accounts`;--> statement-breakpoint
DROP TABLE `finance_budgets`;--> statement-breakpoint
DROP TABLE `finance_card_installments`;--> statement-breakpoint
DROP TABLE `finance_card_purchases`;--> statement-breakpoint
DROP TABLE `finance_cards`;--> statement-breakpoint
DROP TABLE `finance_categories`;--> statement-breakpoint
DROP TABLE `finance_payables`;--> statement-breakpoint
DROP TABLE `finance_planning`;--> statement-breakpoint
DROP TABLE `finance_receivables`;--> statement-breakpoint
DROP TABLE `finance_subcategories`;--> statement-breakpoint
DROP TABLE `finance_transactions`;--> statement-breakpoint
DROP TABLE `growth_goal_history`;--> statement-breakpoint
DROP TABLE `growth_goals`;--> statement-breakpoint
DROP TABLE `growth_journal`;--> statement-breakpoint
DROP TABLE `growth_project_steps`;--> statement-breakpoint
DROP TABLE `growth_project_tasks`;--> statement-breakpoint
DROP TABLE `growth_projects`;--> statement-breakpoint
DROP TABLE `growth_readings`;--> statement-breakpoint
DROP TABLE `growth_reviews`;--> statement-breakpoint
DROP TABLE `growth_skill_history`;--> statement-breakpoint
DROP TABLE `growth_skills`;--> statement-breakpoint
DROP TABLE `growth_steps`;--> statement-breakpoint
DROP TABLE `growth_study_plans`;--> statement-breakpoint
DROP TABLE `growth_study_sessions`;--> statement-breakpoint
DROP TABLE `growth_subjects`;--> statement-breakpoint
DROP TABLE `growth_topics`;--> statement-breakpoint
DROP TABLE `personal_categories`;--> statement-breakpoint
DROP TABLE `personal_habit_entries`;--> statement-breakpoint
DROP TABLE `personal_habits`;--> statement-breakpoint
DROP TABLE `personal_notes`;--> statement-breakpoint
DROP TABLE `personal_routine_checks`;--> statement-breakpoint
DROP TABLE `personal_routine_items`;--> statement-breakpoint
DROP TABLE `personal_routines`;--> statement-breakpoint
DROP TABLE `personal_subtasks`;--> statement-breakpoint
DROP TABLE `personal_tasks`;--> statement-breakpoint
DROP TABLE `saved_links`;