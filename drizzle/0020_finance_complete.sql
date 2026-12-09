ALTER TABLE `finance_card_installments` ADD `payment_transaction_id` text REFERENCES finance_transactions(id);--> statement-breakpoint
ALTER TABLE `finance_cards` ADD `institution` text;--> statement-breakpoint
ALTER TABLE `finance_payables` ADD `transaction_id` text REFERENCES finance_transactions(id);--> statement-breakpoint
ALTER TABLE `finance_receivables` ADD `transaction_id` text REFERENCES finance_transactions(id);--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD `status` text DEFAULT 'CLEARED' NOT NULL;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD `recurrence_source_id` text;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD `recurrence_key` text;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD `recurrence_exclusions` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD `reversal_of_id` text;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD `reversed_at` integer;--> statement-breakpoint
CREATE INDEX `finance_transactions_reversal_idx` ON `finance_transactions` (`reversal_of_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `finance_transactions_reversal_original_uidx` ON `finance_transactions` (`reversal_of_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `finance_transactions_recurrence_occurrence_uidx` ON `finance_transactions` (`recurrence_source_id`,`recurrence_key`);