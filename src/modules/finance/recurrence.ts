import { and, eq, isNull, ne } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { ensureFinanceCompleteSchema } from "./schema-repair";
import { financeTransactions } from "@/lib/db/schema";
import { addDaysKey, todayKey } from "@/modules/personal/service";

export type FinanceRecurrence = "NONE" | "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
type FinanceTransactionRow = typeof financeTransactions.$inferSelect;

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_OCCURRENCES_PER_TRANSACTION = 5000;

export function isFinanceDateKey(value: string): boolean {
  if (!DATE_KEY.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const probe = new Date(Date.UTC(year, month - 1, day, 12));
  return probe.getUTCFullYear() === year && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
}

/**
 * Datas das ocorrências ainda não materializadas. `advanceDate`, já usado pelo
 * restante do projeto, define a cadência DAILY/WEEKLY/MONTHLY/YEARLY.
 */

function pad(number: number): string { return String(number).padStart(2, "0"); }
function daysInMonth(year: number, month: number): number { return new Date(Date.UTC(year, month, 0, 12)).getUTCDate(); }

/** N-ésima ocorrência preservando o dia original, com clamping no último dia do mês/ano. */
export function nthRecurrenceDate(startKey: string, occurrence: number, recurrence: string): string {
  const [year, month, day] = startKey.split("-").map(Number);
  if (recurrence === "DAILY") return addDaysKey(startKey, occurrence);
  if (recurrence === "WEEKLY") return addDaysKey(startKey, occurrence * 7);
  if (recurrence === "MONTHLY") {
    const monthIndex = month - 1 + occurrence;
    const targetYear = year + Math.floor(monthIndex / 12); const targetMonth = (monthIndex % 12) + 1;
    return `${targetYear}-${pad(targetMonth)}-${pad(Math.min(day, daysInMonth(targetYear, targetMonth)))}`;
  }
  if (recurrence === "YEARLY") { const targetYear = year + occurrence; return `${targetYear}-${pad(month)}-${pad(Math.min(day, daysInMonth(targetYear, month)))}`; }
  return startKey;
}

export function recurrenceDates(startKey: string, endKey: string, recurrence: string, max = 500): string[] {
  if (!isFinanceDateKey(startKey) || !isFinanceDateKey(endKey)) throw new Error("Data inválida");
  if (startKey > endKey || recurrence === "NONE") return [];
  const result: string[] = [];
  for (let occurrence = 1; occurrence <= max; occurrence++) { const next = nthRecurrenceDate(startKey, occurrence, recurrence); if (next > endKey) break; if (next > startKey) result.push(next); }
  return result;
}

function occurrenceDates(startKey: string, endKey: string, recurrence: string): string[] {
  return recurrenceDates(startKey, endKey, recurrence, MAX_OCCURRENCES_PER_TRANSACTION);
}

function exclusionsOf(original: FinanceTransactionRow): string[] {
  return Array.isArray(original.recurrenceExclusions) ? original.recurrenceExclusions : [];
}

function clonedRecurringTransaction(original: FinanceTransactionRow, occurrenceKey: string, now: Date): FinanceTransactionRow {
  return {
    ...original,
    id: crypto.randomUUID(),
    occurredOn: occurrenceKey,
    recurrence: "NONE",
    recurrenceSourceId: original.id,
    recurrenceKey: occurrenceKey,
    recurrenceExclusions: [],
    reversalOfId: null,
    reversedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

/** Materializa receitas, despesas e transferências recorrentes, inclusive datas retroativas. Idempotente. */
export async function materializeRecurringTransactions(untilKey = todayKey()): Promise<{ created: number; checked: number }> {
  if (!isFinanceDateKey(untilKey)) throw new Error("Data final inválida");
  await ensureFinanceCompleteSchema();
  const originals = await db.select().from(financeTransactions).where(and(isNull(financeTransactions.recurrenceSourceId), ne(financeTransactions.recurrence, "NONE")));
  let created = 0;
  let checked = 0;

  for (const original of originals) {
    if (original.status === "CANCELED" || !isFinanceDateKey(original.occurredOn) || original.occurredOn > untilKey) continue;
    checked += 1;
    const candidates = occurrenceDates(original.occurredOn, untilKey, original.recurrence);
    if (!candidates.length) continue;
    const excluded = new Set(exclusionsOf(original));
    const existingRows = await db.select({ recurrenceKey: financeTransactions.recurrenceKey }).from(financeTransactions).where(eq(financeTransactions.recurrenceSourceId, original.id));
    const existing = new Set(existingRows.map((row) => row.recurrenceKey).filter((key): key is string => Boolean(key)));
    const now = new Date();
    for (const occurrenceKey of candidates) {
      if (existing.has(occurrenceKey) || excluded.has(occurrenceKey)) continue;
      try {
        await db.insert(financeTransactions).values(clonedRecurringTransaction(original, occurrenceKey, now));
        created += 1;
        existing.add(occurrenceKey);
      } catch {
        // Índice único + outra execução concorrente: ocorrência já materializada.
      }
    }
  }
  return { created, checked };
}

/** Alias explícito para scheduler, testes e outros módulos. */
export async function processFinanceRecurringTransactions(now = new Date()) { return materializeRecurringTransactions(todayKey(now)); }
export async function materializeFinanceRecurringTransactions(untilKey = todayKey()) { return materializeRecurringTransactions(untilKey); }
