import { libsqlClient } from "@/lib/db/client";

type ColumnRepair = { table: string; column: string; definition: string };

// Recovery for partially migrated / schema-drifted databases (non-destructive).
// Fresh databases receive the same columns through drizzle/0020_finance_complete.sql.
const FINANCE_COMPLETE_REPAIRS: ColumnRepair[] = [
  { table: "finance_card_installments", column: "payment_transaction_id", definition: "text" },
  { table: "finance_cards", column: "institution", definition: "text" },
  { table: "finance_payables", column: "transaction_id", definition: "text" },
  { table: "finance_receivables", column: "transaction_id", definition: "text" },
  { table: "finance_transactions", column: "status", definition: "text DEFAULT 'CLEARED' NOT NULL" },
  { table: "finance_transactions", column: "recurrence_source_id", definition: "text" },
  { table: "finance_transactions", column: "recurrence_key", definition: "text" },
  { table: "finance_transactions", column: "recurrence_exclusions", definition: "text DEFAULT '[]' NOT NULL" },
  { table: "finance_transactions", column: "reversal_of_id", definition: "text" },
  { table: "finance_transactions", column: "reversed_at", definition: "integer" },
];

async function hasColumn(table: string, column: string): Promise<boolean> {
  const info = await libsqlClient.execute(`PRAGMA table_info(${table})`);
  return info.rows.some((row) => String((row as { name?: unknown }).name ?? "") === column);
}

export async function ensureFinanceCompleteSchema(): Promise<void> {
  for (const repair of FINANCE_COMPLETE_REPAIRS) {
    if (await hasColumn(repair.table, repair.column)) continue;
    await libsqlClient.execute(`ALTER TABLE ${repair.table} ADD COLUMN ${repair.column} ${repair.definition}`);
  }
}
