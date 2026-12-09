"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { assertAccess } from "@/lib/security/access";
import { db } from "@/lib/db/client";
import {
  financeAccounts,
  financeBudgets,
  financeCardInstallments,
  financeCardPurchases,
  financeCards,
  financeCategories,
  financePayables,
  financePlanning,
  financeReceivables,
  financeSubcategories,
  financeTransactions,
} from "@/lib/db/schema";
import { advanceDate, todayKey } from "@/modules/personal/service";
import { cardInstallmentDueDate } from "./card-dates";
import { parseMoneyMinorStrict } from "./money";
import { materializeRecurringTransactions } from "./recurrence";
import { isFinanceDateKey } from "./recurrence";
import { deleteFinanceTotalBudget, setFinanceTotalBudget, type FinanceTransaction, type FinanceTransactionStatus } from "./service";

function s(fd: FormData, key: string): string { return String(fd.get(key) ?? ""); }
function clean(value: string | null | undefined): string { return String(value ?? "").trim(); }
function uid(): string { return crypto.randomUUID(); }
function optionalId(value: string | null | undefined): string | null { return clean(value) || null; }
function bool(fd: FormData, key: string): boolean { return ["1", "true", "on", "yes"].includes(s(fd, key).toLowerCase()); }
function money(fd: FormData, key: string): number { return parseMoneyMinorStrict(s(fd, key)); }
function moneyOrZero(fd: FormData, key: string): number { return s(fd, key).trim() ? money(fd, key) : 0; }
function safeMoney(value: number, message = "Valor fora do limite"): number { if (!Number.isSafeInteger(value)) throw new Error(message); return value; }
function integer(fd: FormData, key: string, min: number, max: number, fallback?: number): number {
  const raw = s(fd, key).trim();
  if (!raw && fallback !== undefined) return fallback;
  const value = Number(raw || fallback || min);
  if (!Number.isInteger(value) || value < min || value > max) throw new Error(`Número inválido: ${key}`);
  return value;
}
function formDate(value: string | FormData | undefined, key: string): string | undefined {
  if (!value) return undefined;
  if (value instanceof FormData) { const raw = value.get(key); return typeof raw === "string" && raw.trim() ? raw : undefined; }
  return value;
}
function dateKey(value: string, field = "Data", required = true): string {
  const result = clean(value) || (required ? todayKey() : "");
  if (!result && !required) return "";
  if (!isFinanceDateKey(result)) throw new Error(`${field} inválida`);
  return result;
}
function monthKey(value: string): string {
  const month = clean(value) || todayKey().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month) || Number(month.slice(5, 7)) < 1 || Number(month.slice(5, 7)) > 12) throw new Error("Mês inválido");
  return month;
}

function refresh(): void {
  for (const path of ["/finance", "/finance/transactions", "/finance/accounts", "/finance/cards", "/finance/budgets", "/finance/payables", "/finance/receivables", "/finance/planning", "/finance/reports", "/dashboard"]) revalidatePath(path);
}

// ---------- Lançamentos ----------
const transactionTypeSchema = z.enum(["INCOME", "EXPENSE", "TRANSFER"]);
const transactionStatusSchema = z.enum(["PENDING", "CLEARED", "RECONCILED", "CANCELED"]);
const recurrenceSchema = z.enum(["NONE", "DAILY", "WEEKLY", "MONTHLY", "YEARLY"]);
const optionalText = z.string().trim().max(5000).optional().or(z.literal(""));
const optionalShortText = z.string().trim().max(240).optional().or(z.literal(""));
const optionalIdSchema = z.string().trim().min(1).max(240).optional().or(z.literal(""));

const transactionSchema = z.object({
  type: transactionTypeSchema,
  status: transactionStatusSchema.default("CLEARED"),
  amountMinor: z.number().int().positive().safe(),
  description: z.string().trim().min(1).max(240),
  occurredOn: z.string().min(1).refine(isFinanceDateKey, "Data inválida"),
  categoryId: optionalIdSchema,
  subcategoryId: optionalIdSchema,
  accountId: z.string().trim().min(1),
  toAccountId: optionalIdSchema,
  paymentMethod: optionalShortText,
  notes: optionalText,
  recurrence: recurrenceSchema.default("NONE"),
});
type TransactionInput = z.infer<typeof transactionSchema>;
type TransactionInsert = typeof financeTransactions.$inferInsert;

function transactionFromForm(fd: FormData): TransactionInput {
  return transactionSchema.parse({
    type: s(fd, "type") || "EXPENSE",
    status: s(fd, "status") || "CLEARED",
    amountMinor: money(fd, "amount"),
    description: s(fd, "description"),
    occurredOn: s(fd, "occurredOn") || todayKey(),
    categoryId: s(fd, "categoryId"),
    subcategoryId: s(fd, "subcategoryId"),
    accountId: s(fd, "accountId"),
    toAccountId: s(fd, "toAccountId"),
    paymentMethod: s(fd, "paymentMethod"),
    notes: s(fd, "notes"),
    recurrence: s(fd, "recurrence") || "NONE",
  });
}

function transactionValues(data: TransactionInput): Omit<TransactionInsert, "id" | "createdAt"> {
  return {
    type: data.type,
    status: data.status ?? "CLEARED",
    amountMinor: data.amountMinor,
    description: data.description,
    occurredOn: data.occurredOn,
    categoryId: optionalId(data.categoryId),
    subcategoryId: optionalId(data.subcategoryId),
    accountId: data.accountId,
    toAccountId: data.type === "TRANSFER" ? optionalId(data.toAccountId) : null,
    paymentMethod: optionalId(data.paymentMethod),
    notes: optionalId(data.notes),
    recurrence: data.recurrence,
    updatedAt: new Date(),
  };
}

async function assertTransactionReferences(data: TransactionInput): Promise<void> {
  const [accounts, categories, subcategories] = await Promise.all([db.select().from(financeAccounts), db.select().from(financeCategories), db.select().from(financeSubcategories)]);
  const account = accounts.find((item) => item.id === data.accountId);
  if (!account) throw new Error("Conta de origem não encontrada");
  if (data.type === "TRANSFER") {
    if (!data.toAccountId) throw new Error("Conta de destino obrigatória");
    if (data.toAccountId === data.accountId) throw new Error("Contas de origem e destino devem ser diferentes");
    if (!accounts.some((item) => item.id === data.toAccountId)) throw new Error("Conta de destino não encontrada");
  }
  if (data.categoryId) {
    const category = categories.find((item) => item.id === data.categoryId);
    if (!category) throw new Error("Categoria não encontrada");
    if (data.type === "INCOME" && category.kind === "EXPENSE") throw new Error("Categoria não permitida para receita");
    if (data.type === "EXPENSE" && category.kind === "INCOME") throw new Error("Categoria não permitida para despesa");
  }
  if (data.subcategoryId) {
    if (!data.categoryId) throw new Error("Selecione uma categoria antes da subcategoria");
    const subcategory = subcategories.find((item) => item.id === data.subcategoryId);
    if (!subcategory) throw new Error("Subcategoria não encontrada");
    if (subcategory.categoryId !== data.categoryId) throw new Error("Subcategoria não pertence à categoria selecionada");
  }
}

async function assertNotExactDuplicate(data: TransactionInput, excludeTransactionId?: string): Promise<void> {
  const existing = await db.select().from(financeTransactions);
  const toAccountId = data.type === "TRANSFER" ? optionalId(data.toAccountId) : null;
  const duplicate = existing.some((transaction) =>
    transaction.id !== excludeTransactionId &&
    !transaction.reversalOfId &&
    !transaction.recurrenceSourceId &&
    transaction.type === data.type &&
    transaction.amountMinor === data.amountMinor &&
    transaction.description.trim().toLowerCase() === data.description.trim().toLowerCase() &&
    transaction.occurredOn === data.occurredOn &&
    transaction.accountId === data.accountId &&
    transaction.toAccountId === toAccountId &&
    transaction.categoryId === optionalId(data.categoryId) &&
    transaction.subcategoryId === optionalId(data.subcategoryId));
  if (duplicate) throw new Error("Lançamento duplicado; confira os dados ou marque 'Permitir duplicata idêntica'");
}

async function removeUnprotectedGeneratedRecurrences(originalId: string): Promise<void> {
  const generated = await db.select().from(financeTransactions).where(eq(financeTransactions.recurrenceSourceId, originalId));
  if (!generated.length) return;
  const reversals = await db.select({ reversalOfId: financeTransactions.reversalOfId }).from(financeTransactions);
  const protectedIds = new Set(reversals.map((reversal) => reversal.reversalOfId).filter((id): id is string => Boolean(id)));
  for (const occurrence of generated) if (!protectedIds.has(occurrence.id)) await db.delete(financeTransactions).where(eq(financeTransactions.id, occurrence.id));
}

async function syncRecurringOriginal(originalId: string): Promise<void> {
  const [original] = await db.select().from(financeTransactions).where(eq(financeTransactions.id, originalId)).limit(1);
  if (!original || original.recurrenceSourceId) return;
  await removeUnprotectedGeneratedRecurrences(originalId);
  await db.update(financeTransactions).set({ recurrenceExclusions: [] }).where(eq(financeTransactions.id, originalId));
  if (original.recurrence !== "NONE" && original.status !== "CANCELED") await materializeRecurringTransactions(todayKey());
}

function reversalValues(original: FinanceTransaction, occurredOn: string, id: string, reversalOfId: string): TransactionInsert {
  const transfer = original.type === "TRANSFER";
  if (transfer && !original.toAccountId) throw new Error("Transferência original sem conta de destino");
  const createdAt = new Date();
  return {
    id,
    type: original.type,
    status: "CLEARED",
    amountMinor: transfer ? original.amountMinor : -original.amountMinor,
    description: `Estorno: ${original.description}`.slice(0, 240),
    occurredOn,
    categoryId: original.categoryId,
    subcategoryId: original.subcategoryId,
    accountId: transfer ? original.toAccountId! : original.accountId,
    toAccountId: transfer ? original.accountId : null,
    paymentMethod: original.paymentMethod,
    notes: [`Estorno do lançamento ${original.id}`, original.notes].filter(Boolean).join("\n").slice(0, 5000),
    recurrence: "NONE",
    recurrenceSourceId: null,
    recurrenceKey: null,
    recurrenceExclusions: [],
    reversalOfId,
    reversedAt: null,
    createdAt,
    updatedAt: createdAt,
  };
}

async function syncReversalForOriginal(originalBefore: FinanceTransaction, updatedOriginal: FinanceTransaction): Promise<void> {
  const reversals = await db.select().from(financeTransactions);
  const reversal = reversals.find((transaction) => transaction.reversalOfId === originalBefore.id);
  if (!reversal) return;
  const values = reversalValues(updatedOriginal, reversal.occurredOn, reversal.id, originalBefore.id);
  await db.update(financeTransactions).set({
    type: values.type,
    status: isEffectiveStatus(updatedOriginal.status) ? "CLEARED" : "CANCELED",
    amountMinor: values.amountMinor,
    description: values.description,
    categoryId: values.categoryId,
    subcategoryId: values.subcategoryId,
    accountId: values.accountId,
    toAccountId: values.toAccountId,
    paymentMethod: values.paymentMethod,
    notes: values.notes,
    updatedAt: new Date(),
  }).where(eq(financeTransactions.id, reversal.id));
}

function isEffectiveStatus(status: FinanceTransactionStatus | string): boolean { return status !== "CANCELED" && status !== "PENDING"; }

async function revertPayableForTransaction(transactionId: string): Promise<void> {
  const payables = await db.select().from(financePayables);
  for (const payable of payables.filter((item) => item.transactionId === transactionId)) {
    await db.update(financePayables).set({ status: "PENDING", paidAt: null, updatedAt: new Date() }).where(eq(financePayables.id, payable.id));
  }
}
async function revertReceivableForTransaction(transactionId: string): Promise<void> {
  const receivables = await db.select().from(financeReceivables);
  for (const receivable of receivables.filter((item) => item.transactionId === transactionId)) {
    await db.update(financeReceivables).set({ status: "PENDING", receivedAt: null, updatedAt: new Date() }).where(eq(financeReceivables.id, receivable.id));
  }
}
async function revertCardInstallmentsForTransaction(transactionId: string): Promise<void> {
  const installments = await db.select().from(financeCardInstallments);
  for (const installment of installments.filter((item) => item.paymentTransactionId === transactionId)) {
    await db.update(financeCardInstallments).set({ status: "PENDING", paidAt: null }).where(eq(financeCardInstallments.id, installment.id));
  }
}

async function restorePayableForTransaction(transactionId: string): Promise<void> {
  const payables = await db.select().from(financePayables); for (const payable of payables.filter((item) => item.transactionId === transactionId && item.status === "PENDING")) await db.update(financePayables).set({ status: "PAID", paidAt: new Date(), updatedAt: new Date() }).where(eq(financePayables.id, payable.id));
}
async function restoreReceivableForTransaction(transactionId: string): Promise<void> { const receivables = await db.select().from(financeReceivables); for (const receivable of receivables.filter((item) => item.transactionId === transactionId && item.status === "PENDING")) await db.update(financeReceivables).set({ status: "RECEIVED", receivedAt: new Date(), updatedAt: new Date() }).where(eq(financeReceivables.id, receivable.id)); }
async function restoreCardInstallmentsForTransaction(transactionId: string): Promise<void> { const installments = await db.select().from(financeCardInstallments); for (const installment of installments.filter((item) => item.paymentTransactionId === transactionId && item.status === "PENDING")) await db.update(financeCardInstallments).set({ status: "PAID", paidAt: new Date() }).where(eq(financeCardInstallments.id, installment.id)); }
async function restoreLinkedObligations(transactionId: string): Promise<void> { await Promise.all([restorePayableForTransaction(transactionId), restoreReceivableForTransaction(transactionId), restoreCardInstallmentsForTransaction(transactionId)]); }


async function releaseLinkedObligations(transactionId: string): Promise<void> {
  const payables = await db.select().from(financePayables); for (const payable of payables.filter((item) => item.transactionId === transactionId)) await db.update(financePayables).set({ status: "PENDING", paidAt: null, transactionId: null, updatedAt: new Date() }).where(eq(financePayables.id, payable.id));
  const receivables = await db.select().from(financeReceivables); for (const receivable of receivables.filter((item) => item.transactionId === transactionId)) await db.update(financeReceivables).set({ status: "PENDING", receivedAt: null, transactionId: null, updatedAt: new Date() }).where(eq(financeReceivables.id, receivable.id));
  const installments = await db.select().from(financeCardInstallments); for (const installment of installments.filter((item) => item.paymentTransactionId === transactionId)) await db.update(financeCardInstallments).set({ status: "PENDING", paidAt: null, paymentTransactionId: null }).where(eq(financeCardInstallments.id, installment.id));
}

async function revertLinkedObligations(transactionId: string): Promise<void> {
  await Promise.all([revertPayableForTransaction(transactionId), revertReceivableForTransaction(transactionId), revertCardInstallmentsForTransaction(transactionId)]);
}

export async function createFinanceTransactionAction(fd: FormData): Promise<void> {
  await assertAccess();
  const data = transactionFromForm(fd);
  await assertTransactionReferences(data);
  if (!bool(fd, "forceDuplicate")) await assertNotExactDuplicate(data);
  const createdAt = new Date();
  await db.insert(financeTransactions).values({ id: uid(), ...transactionValues(data), createdAt, updatedAt: createdAt });
  if (data.recurrence !== "NONE" && data.status !== "CANCELED") await materializeRecurringTransactions(todayKey());
  refresh();
}

export async function updateFinanceTransactionAction(transactionId: string, fd: FormData): Promise<void> {
  await assertAccess();
  if (!clean(transactionId)) throw new Error("Lançamento inválido");
  const [existing] = await db.select().from(financeTransactions).where(eq(financeTransactions.id, transactionId)).limit(1);
  if (!existing) throw new Error("Lançamento não encontrado");
  let data = transactionFromForm(fd);
  if (existing.recurrenceSourceId) data = { ...data, recurrence: "NONE" };
  await assertTransactionReferences(data);
  const recurringOriginal = !existing.recurrenceSourceId && !existing.reversalOfId;
  const updatedOriginal: FinanceTransaction = { ...existing, ...transactionValues(data), id: existing.id, createdAt: existing.createdAt, updatedAt: new Date() };
  await db.update(financeTransactions).set(transactionValues(data)).where(eq(financeTransactions.id, transactionId));
  if (existing.reversedAt) await syncReversalForOriginal(existing, updatedOriginal);
  if (recurringOriginal && (existing.recurrence !== "NONE" || data.recurrence !== "NONE")) await syncRecurringOriginal(transactionId);
  refresh();
}

export async function cancelFinanceTransactionAction(transactionId: string): Promise<void> {
  await assertAccess();
  const [existing] = await db.select().from(financeTransactions).where(eq(financeTransactions.id, transactionId)).limit(1);
  if (!existing || existing.status === "CANCELED") return;
  const now = new Date();
  if (existing.reversalOfId) {
    await db.update(financeTransactions).set({ status: "CANCELED", updatedAt: now }).where(eq(financeTransactions.id, transactionId));
    const otherActiveReversal = (await db.select().from(financeTransactions)).some((transaction) => transaction.reversalOfId === existing.reversalOfId && transaction.id !== transactionId && transaction.status !== "CANCELED");
    if (!otherActiveReversal) await db.update(financeTransactions).set({ reversedAt: null }).where(eq(financeTransactions.id, existing.reversalOfId));
    await restoreLinkedObligations(existing.reversalOfId);
  } else {
    await db.update(financeTransactions).set({ status: "CANCELED", updatedAt: now }).where(eq(financeTransactions.id, transactionId));
    const reversals = await db.select().from(financeTransactions);
    for (const reversal of reversals.filter((transaction) => transaction.reversalOfId === transactionId)) await db.update(financeTransactions).set({ status: "CANCELED", updatedAt: now }).where(eq(financeTransactions.id, reversal.id));
    if (existing.recurrenceSourceId === null && existing.recurrence !== "NONE") {
      for (const occurrence of reversals) void occurrence;
      const generated = await db.select().from(financeTransactions).where(eq(financeTransactions.recurrenceSourceId, transactionId));
      for (const occurrence of generated) await db.update(financeTransactions).set({ status: "CANCELED" }).where(eq(financeTransactions.id, occurrence.id));
    } else if (existing.recurrenceSourceId) {
      // Chave recurrenceKey permanece, impedindo recriação da ocorrência cancelada.
    }
    await revertLinkedObligations(transactionId);
  }
  refresh();
}

export async function reverseFinanceTransactionAction(transactionId: string, reversalOn?: string | FormData): Promise<void> {
  await assertAccess();
  const reversalDate = dateKey(formDate(reversalOn, "reversalOn") ?? todayKey(), "Data do estorno");
  await reverseTransaction(transactionId, reversalDate);
  refresh();
}

async function reverseTransaction(transactionId: string, reversalDate: string): Promise<string | null> {
  const [original] = await db.select().from(financeTransactions).where(eq(financeTransactions.id, transactionId)).limit(1);
  if (!original || original.reversalOfId || original.reversedAt || original.status === "CANCELED") return null;
  if (!isEffectiveStatus(original.status)) throw new Error("Só lançamentos efetivados podem ser estornados");
  const existingReversal = (await db.select().from(financeTransactions)).find((transaction) => transaction.reversalOfId === transactionId);
  if (existingReversal) return existingReversal.id;
  const reversalId = uid();
  await db.insert(financeTransactions).values(reversalValues(original, reversalDate, reversalId, transactionId));
  await db.update(financeTransactions).set({ reversedAt: new Date(), updatedAt: new Date() }).where(eq(financeTransactions.id, transactionId));
  await revertLinkedObligations(transactionId);
  return reversalId;
}



export async function deleteFinanceTransactionAction(transactionId: string): Promise<void> {
  await assertAccess();
  const [existing] = await db.select().from(financeTransactions).where(eq(financeTransactions.id, transactionId)).limit(1); if (!existing) return;
  const all = await db.select().from(financeTransactions);

  if (existing.reversalOfId) {
    const originalId = existing.reversalOfId;
    await db.delete(financeTransactions).where(eq(financeTransactions.id, transactionId));
    const remaining = await db.select().from(financeTransactions);
    if (!remaining.some((transaction) => transaction.reversalOfId === originalId)) await db.update(financeTransactions).set({ reversedAt: null }).where(eq(financeTransactions.id, originalId));
    await restoreLinkedObligations(originalId); refresh(); return;
  }

  if (existing.recurrenceSourceId) {
    const originalId = existing.recurrenceSourceId; const occurrenceKey = existing.recurrenceKey;
    const linkedReversals = all.filter((transaction) => transaction.reversalOfId === transactionId);
    for (const linked of linkedReversals) await db.delete(financeTransactions).where(eq(financeTransactions.id, linked.id));
    await db.delete(financeTransactions).where(eq(financeTransactions.id, transactionId));
    if (occurrenceKey) { const [original] = await db.select().from(financeTransactions).where(eq(financeTransactions.id, originalId)).limit(1); if (original && !original.recurrenceSourceId && original.recurrence !== "NONE") { const exclusions = Array.isArray(original.recurrenceExclusions) ? original.recurrenceExclusions : []; await db.update(financeTransactions).set({ recurrenceExclusions: [...new Set([...exclusions, occurrenceKey])] }).where(eq(financeTransactions.id, originalId)); } }
    refresh(); return;
  }

  const linkedReversals = all.filter((transaction) => transaction.reversalOfId === transactionId); for (const linked of linkedReversals) await db.delete(financeTransactions).where(eq(financeTransactions.id, linked.id));
  const generated = all.filter((transaction) => transaction.recurrenceSourceId === transactionId); for (const occurrence of generated) { const otherReversals = await db.select().from(financeTransactions).where(eq(financeTransactions.reversalOfId, occurrence.id)); if (!otherReversals.length) await db.delete(financeTransactions).where(eq(financeTransactions.id, occurrence.id)); }
  await db.delete(financeTransactions).where(eq(financeTransactions.id, transactionId)); await releaseLinkedObligations(transactionId); refresh();
}

// ---------- Categorias ----------
const categoryKindSchema = z.enum(["INCOME", "EXPENSE", "BOTH"]);
function color(value: string): string { const result = clean(value) || "#f4511e"; if (!/^#[0-9a-fA-F]{6}$/.test(result)) throw new Error("Cor inválida"); return result; }

export async function createFinanceCategoryAction(fd: FormData): Promise<void> {
  await assertAccess();
  const name = clean(s(fd, "name")).slice(0, 120); if (!name) throw new Error("Nome obrigatório");
  const kind = categoryKindSchema.parse(s(fd, "kind") || "EXPENSE");
  await db.insert(financeCategories).values({ id: uid(), name, kind, color: color(s(fd, "color")), createdAt: new Date() });
  refresh();
}
export async function updateFinanceCategoryAction(categoryId: string, fd: FormData): Promise<void> {
  await assertAccess(); if (!clean(categoryId)) throw new Error("Categoria inválida");
  const name = clean(s(fd, "name")).slice(0, 120); if (!name) throw new Error("Nome obrigatório");
  const kind = categoryKindSchema.parse(s(fd, "kind") || "EXPENSE");
  await db.update(financeCategories).set({ name, kind, color: color(s(fd, "color")) }).where(eq(financeCategories.id, categoryId)); refresh();
}
export async function deleteFinanceCategoryAction(categoryId: string): Promise<void> { await assertAccess(); await db.delete(financeCategories).where(eq(financeCategories.id, categoryId)); refresh(); }
export async function createFinanceSubcategoryAction(fd: FormData): Promise<void> {
  await assertAccess(); const categoryId = clean(s(fd, "categoryId")); const name = clean(s(fd, "name")).slice(0, 120); if (!categoryId || !name) throw new Error("Categoria e nome obrigatórios");
  const [category] = await db.select().from(financeCategories).where(eq(financeCategories.id, categoryId)).limit(1); if (!category) throw new Error("Categoria não encontrada");
  await db.insert(financeSubcategories).values({ id: uid(), categoryId, name, createdAt: new Date() }); refresh();
}
export async function updateFinanceSubcategoryAction(subcategoryId: string, fd: FormData): Promise<void> {
  await assertAccess(); const name = clean(s(fd, "name")).slice(0, 120); if (!name) throw new Error("Nome obrigatório"); await db.update(financeSubcategories).set({ name }).where(eq(financeSubcategories.id, subcategoryId)); refresh();
}
export async function deleteFinanceSubcategoryAction(subcategoryId: string): Promise<void> { await assertAccess(); await db.delete(financeSubcategories).where(eq(financeSubcategories.id, subcategoryId)); refresh(); }

// ---------- Contas ----------
const accountKindSchema = z.enum(["CASH", "BANK", "CHECKING", "SAVINGS", "WALLET", "DIGITAL", "OTHER", "CUSTOM"]);
function currency(value: string): string { const result = clean(value || "BRL").toUpperCase().slice(0, 3); if (!/^[A-Z]{3}$/.test(result)) throw new Error("Moeda inválida"); return result; }
function accountName(fd: FormData): string { const name = clean(s(fd, "name")); if (!name) throw new Error("Nome obrigatório"); return name.slice(0, 160); }

export async function createFinanceAccountAction(fd: FormData): Promise<void> {
  await assertAccess();
  const createdAt = new Date();
  await db.insert(financeAccounts).values({ id: uid(), name: accountName(fd), kind: accountKindSchema.parse(s(fd, "kind") || "BANK"), initialBalanceMinor: safeMoney(moneyOrZero(fd, "initialBalance")), currency: currency(s(fd, "currency")), createdAt, updatedAt: createdAt }); refresh();
}
export async function updateFinanceAccountAction(accountId: string, fd: FormData): Promise<void> {
  await assertAccess(); if (!clean(accountId)) throw new Error("Conta inválida");
  await db.update(financeAccounts).set({ name: accountName(fd), kind: accountKindSchema.parse(s(fd, "kind") || "BANK"), initialBalanceMinor: safeMoney(moneyOrZero(fd, "initialBalance")), currency: currency(s(fd, "currency")), updatedAt: new Date() }).where(eq(financeAccounts.id, accountId)); refresh();
}
export async function deleteFinanceAccountAction(accountId: string): Promise<void> {
  await assertAccess(); const transactions = await db.select().from(financeTransactions); if (transactions.some((transaction) => transaction.accountId === accountId || transaction.toAccountId === accountId)) throw new Error("Conta possui movimentações; cancele ou exclua os lançamentos antes de excluir"); await db.delete(financeAccounts).where(eq(financeAccounts.id, accountId)); refresh();
}

// ---------- Cartões ----------
function cardDay(fd: FormData, key: string, fallback: number): number { return integer(fd, key, 1, 31, fallback); }
async function assertAccountId(accountId: string | null): Promise<void> { if (accountId && !(await db.select().from(financeAccounts)).some((account) => account.id === accountId)) throw new Error("Conta vinculada não encontrada"); }
async function assertCardReferences(cardId: string, categoryId: string | null, subcategoryId: string | null): Promise<void> {
  if (!(await db.select().from(financeCards)).some((card) => card.id === cardId)) throw new Error("Cartão não encontrado");
  if (categoryId) { const category = (await db.select().from(financeCategories)).find((item) => item.id === categoryId); if (!category) throw new Error("Categoria não encontrada"); if (category.kind === "INCOME") throw new Error("Categoria de receita não permitida para compra"); }
  if (subcategoryId) { if (!categoryId) throw new Error("Selecione uma categoria"); const subcategory = (await db.select().from(financeSubcategories)).find((item) => item.id === subcategoryId); if (!subcategory || subcategory.categoryId !== categoryId) throw new Error("Subcategoria incompatível"); }
}

export async function createFinanceCardAction(fd: FormData): Promise<void> {
  await assertAccess(); const name = clean(s(fd, "name")); if (!name) throw new Error("Nome obrigatório"); const accountId = optionalId(s(fd, "accountId")); await assertAccountId(accountId); const createdAt = new Date(); const limitMinor = safeMoney(moneyOrZero(fd, "limit"), "Limite inválido"); if (limitMinor < 0) throw new Error("Limite não pode ser negativo");
  await db.insert(financeCards).values({ id: uid(), name: name.slice(0, 160), institution: optionalId(s(fd, "institution")), accountId, limitMinor, closingDay: cardDay(fd, "closingDay", 1), dueDay: cardDay(fd, "dueDay", 10), createdAt, updatedAt: createdAt }); refresh();
}
export async function updateFinanceCardAction(cardId: string, fd: FormData): Promise<void> {
  await assertAccess(); const name = clean(s(fd, "name")); if (!name) throw new Error("Nome obrigatório"); const accountId = optionalId(s(fd, "accountId")); await assertAccountId(accountId); const limitMinor = safeMoney(moneyOrZero(fd, "limit"), "Limite inválido"); if (limitMinor < 0) throw new Error("Limite não pode ser negativo");
  await db.update(financeCards).set({ name: name.slice(0, 160), institution: optionalId(s(fd, "institution")), accountId, limitMinor, closingDay: cardDay(fd, "closingDay", 1), dueDay: cardDay(fd, "dueDay", 10), updatedAt: new Date() }).where(eq(financeCards.id, cardId)); refresh();
}
export async function deleteFinanceCardAction(cardId: string): Promise<void> {
  await assertAccess(); const installments = await db.select().from(financeCardInstallments); const paid = installments.filter((installment) => installment.cardId === cardId && installment.paymentTransactionId); for (const installment of paid) if (installment.paymentTransactionId) await reverseTransaction(installment.paymentTransactionId, todayKey()); await db.delete(financeCards).where(eq(financeCards.id, cardId)); refresh();
}

function buildCardInstallments(purchaseId: string, cardId: string, amountMinor: number, installmentCount: number, purchasedOn: string, closingDay: number, dueDay: number): (typeof financeCardInstallments.$inferInsert)[] {
  const installmentAmount = Math.floor(amountMinor / installmentCount); const remainder = amountMinor - installmentAmount * installmentCount;
  return Array.from({ length: installmentCount }, (_, index) => ({ id: uid(), purchaseId, cardId, installmentNumber: index + 1, amountMinor: installmentAmount + (index === 0 ? remainder : 0), dueDate: cardInstallmentDueDate(purchasedOn, closingDay, dueDay, index), status: "PENDING" as const, paidAt: null, paymentTransactionId: null, createdAt: new Date() }));
}

export async function createFinanceCardPurchaseAction(fd: FormData): Promise<void> {
  await assertAccess(); const cardId = clean(s(fd, "cardId")); const amountMinor = safeMoney(money(fd, "amount")); const description = clean(s(fd, "description")).slice(0, 240); if (!cardId || !description || amountMinor <= 0) throw new Error("Cartão, descrição e valor são obrigatórios");
  const [card] = await db.select().from(financeCards).where(eq(financeCards.id, cardId)).limit(1); if (!card) throw new Error("Cartão não encontrado"); const categoryId = optionalId(s(fd, "categoryId")); const subcategoryId = optionalId(s(fd, "subcategoryId")); await assertCardReferences(cardId, categoryId, subcategoryId); const installmentCount = integer(fd, "installmentCount", 1, 120, 1); const purchaseId = uid(); const purchasedOn = dateKey(s(fd, "purchasedOn") || todayKey(), "Data da compra");
  await db.insert(financeCardPurchases).values({ id: purchaseId, cardId, description, amountMinor, purchasedOn, categoryId, subcategoryId, installmentCount, createdAt: new Date() });
  const installments = buildCardInstallments(purchaseId, cardId, amountMinor, installmentCount, purchasedOn, card.closingDay, card.dueDay); for (const installment of installments) await db.insert(financeCardInstallments).values(installment); refresh();
}

export async function updateFinanceCardPurchaseAction(purchaseId: string, fd: FormData): Promise<void> {
  await assertAccess(); const [purchase] = await db.select().from(financeCardPurchases).where(eq(financeCardPurchases.id, purchaseId)).limit(1); if (!purchase) throw new Error("Compra não encontrada"); const installed = await db.select().from(financeCardInstallments).where(eq(financeCardInstallments.purchaseId, purchaseId)); if (installed.some((installment) => installment.status === "PAID")) throw new Error("Não é possível alterar compra com parcelas pagas; faça o estorno primeiro");
  const [card] = await db.select().from(financeCards).where(eq(financeCards.id, purchase.cardId)).limit(1); if (!card) throw new Error("Cartão não encontrado"); const description = clean(s(fd, "description") || purchase.description).slice(0, 240); const amountMinor = s(fd, "amount").trim() ? safeMoney(money(fd, "amount")) : purchase.amountMinor; if (!description || amountMinor <= 0) throw new Error("Descrição e valor válidos obrigatórios"); const categoryId = s(fd, "categoryId") ? optionalId(s(fd, "categoryId")) : purchase.categoryId; const subcategoryId = s(fd, "subcategoryId") ? optionalId(s(fd, "subcategoryId")) : purchase.subcategoryId; await assertCardReferences(purchase.cardId, categoryId, subcategoryId); const purchasedOn = s(fd, "purchasedOn").trim() ? dateKey(s(fd, "purchasedOn"), "Data da compra") : purchase.purchasedOn; const installmentCount = integer(fd, "installmentCount", 1, 120, purchase.installmentCount);
  await db.delete(financeCardInstallments).where(eq(financeCardInstallments.purchaseId, purchaseId)); await db.update(financeCardPurchases).set({ description, amountMinor, purchasedOn, categoryId, subcategoryId, installmentCount }).where(eq(financeCardPurchases.id, purchaseId)); const rebuilt = buildCardInstallments(purchaseId, purchase.cardId, amountMinor, installmentCount, purchasedOn, card.closingDay, card.dueDay); for (const installment of rebuilt) await db.insert(financeCardInstallments).values(installment); refresh();
}
export async function deleteFinanceCardPurchaseAction(purchaseId: string): Promise<void> { await assertAccess(); const installed = await db.select().from(financeCardInstallments).where(eq(financeCardInstallments.purchaseId, purchaseId)); if (installed.some((installment) => installment.status === "PAID")) throw new Error("Não é possível excluir compra com parcelas pagas; faça o estorno primeiro"); await db.delete(financeCardPurchases).where(eq(financeCardPurchases.id, purchaseId)); refresh(); }
export async function cancelFinanceCardPurchaseAction(purchaseId: string): Promise<void> { await assertAccess(); const installed = await db.select().from(financeCardInstallments).where(eq(financeCardInstallments.purchaseId, purchaseId)); if (installed.some((installment) => installment.status === "PAID")) throw new Error("Não é possível cancelar compra com parcelas pagas; faça o estorno primeiro"); for (const installment of installed.filter((item) => item.status === "PENDING" || item.status === "CLOSED")) await db.update(financeCardInstallments).set({ status: "CANCELED", paymentTransactionId: null, paidAt: null }).where(eq(financeCardInstallments.id, installment.id)); refresh(); }

export async function closeFinanceCardInvoiceAction(cardId: string, dueDate: string): Promise<void> { await assertAccess(); const invoiceDate = dateKey(dueDate, "Vencimento"); await db.update(financeCardInstallments).set({ status: "CLOSED" }).where(and(eq(financeCardInstallments.cardId, cardId), eq(financeCardInstallments.dueDate, invoiceDate), eq(financeCardInstallments.status, "PENDING"))); refresh(); }


export async function payFinanceCardInvoiceAction(cardId: string, dueDate: string, paidOn?: string | FormData): Promise<void> {
  await assertAccess();
  const invoiceDate = dateKey(dueDate, "Vencimento");
  const occurredOn = dateKey(formDate(paidOn, "paidOn") ?? todayKey(), "Data de pagamento");
  const [card] = await db.select().from(financeCards).where(eq(financeCards.id, cardId)).limit(1);
  if (!card) throw new Error("Cartão não encontrado");
  const invoiceInstallments = await db.select().from(financeCardInstallments).where(and(eq(financeCardInstallments.cardId, cardId), eq(financeCardInstallments.dueDate, invoiceDate)));
  const unpaid = invoiceInstallments.filter((installment) => installment.status === "PENDING" || installment.status === "CLOSED");
  const amountMinor = unpaid.reduce((sum, installment) => sum + installment.amountMinor, 0);
  if (!unpaid.length || amountMinor <= 0) return;
  const paidAt = new Date();
  const paymentTransactionId = card.accountId ? uid() : null;
  if (paymentTransactionId && card.accountId) await db.insert(financeTransactions).values({ id: paymentTransactionId, type: "EXPENSE", status: "CLEARED", amountMinor, description: `Fatura ${card.name} ${invoiceDate}`, occurredOn, categoryId: null, subcategoryId: null, accountId: card.accountId, toAccountId: null, paymentMethod: "Cartão", notes: `Pagamento de ${unpaid.length} parcela(s); vencimento ${invoiceDate}.`, recurrence: "NONE", createdAt: new Date(), updatedAt: new Date() });
  for (const installment of unpaid) await db.update(financeCardInstallments).set({ status: "PAID", paidAt, paymentTransactionId }).where(eq(financeCardInstallments.id, installment.id));
  refresh();
}

export async function markFinanceCardInstallmentPaidAction(installmentId: string, paidOn?: string | FormData): Promise<void> {
  await assertAccess();
  const [installment] = await db.select().from(financeCardInstallments).where(eq(financeCardInstallments.id, installmentId)).limit(1);
  if (!installment || installment.status === "PAID" || installment.status === "CANCELED") return;
  if (installment.status !== "PENDING" && installment.status !== "CLOSED") return;
  const [purchase] = await db.select().from(financeCardPurchases).where(eq(financeCardPurchases.id, installment.purchaseId)).limit(1);
  const [card] = await db.select().from(financeCards).where(eq(financeCards.id, installment.cardId)).limit(1);
  const paidAt = new Date(); const occurredOn = dateKey(formDate(paidOn, "paidOn") ?? todayKey(), "Data de pagamento"); const paymentTransactionId = card?.accountId ? uid() : null;
  if (paymentTransactionId && card?.accountId) await db.insert(financeTransactions).values({ id: paymentTransactionId, type: "EXPENSE", amountMinor: installment.amountMinor, description: `${purchase?.description ?? "Compra no cartão"} ${installment.installmentNumber}/${purchase?.installmentCount ?? 1}`.slice(0, 240), occurredOn, categoryId: purchase?.categoryId ?? null, subcategoryId: purchase?.subcategoryId ?? null, accountId: card.accountId, toAccountId: null, paymentMethod: "Cartão", notes: null, recurrence: "NONE", status: "CLEARED", createdAt: new Date(), updatedAt: new Date() });
  await db.update(financeCardInstallments).set({ status: "PAID", paidAt, paymentTransactionId }).where(eq(financeCardInstallments.id, installmentId)); refresh();
}
export async function cancelFinanceCardInvoiceAction(cardId: string, dueDate: string): Promise<void> {
  await assertAccess();
  const invoiceDate = dateKey(dueDate, "Vencimento");
  const invoiceInstallments = await db.select().from(financeCardInstallments).where(and(eq(financeCardInstallments.cardId, cardId), eq(financeCardInstallments.dueDate, invoiceDate)));
  const paymentTransactionIds = [...new Set(invoiceInstallments.map((installment) => installment.paymentTransactionId).filter((id): id is string => Boolean(id)))];
  for (const transactionId of paymentTransactionIds) await reverseTransaction(transactionId, todayKey());
  const current = await db.select().from(financeCardInstallments).where(and(eq(financeCardInstallments.cardId, cardId), eq(financeCardInstallments.dueDate, invoiceDate)));
  for (const installment of current.filter((item) => item.status === "PENDING" || item.status === "CLOSED")) await db.update(financeCardInstallments).set({ status: "CANCELED", paidAt: null, paymentTransactionId: null }).where(eq(financeCardInstallments.id, installment.id));
  refresh();
}

// ---------- Contas a pagar ----------
async function assertFinanceCategory(categoryId: string | null, type: "INCOME" | "EXPENSE" | "BOTH" = "EXPENSE"): Promise<void> {
  if (!categoryId) return;
  const [category] = await db.select().from(financeCategories).where(eq(financeCategories.id, categoryId)).limit(1); if (!category) throw new Error("Categoria não encontrada"); if (category.kind !== "BOTH" && category.kind !== type) throw new Error("Categoria incompatível");
}
async function assertFinanceAccount(accountId: string | null): Promise<void> { if (accountId && !(await db.select().from(financeAccounts)).some((account) => account.id === accountId)) throw new Error("Conta não encontrada"); }

export async function createFinancePayableAction(fd: FormData): Promise<void> {
  await assertAccess(); const title = clean(s(fd, "title")).slice(0, 240); const amountMinor = safeMoney(money(fd, "amount")); if (!title || amountMinor <= 0) throw new Error("Título e valor obrigatórios"); const categoryId = optionalId(s(fd, "categoryId")); const accountId = optionalId(s(fd, "accountId")); await assertFinanceCategory(categoryId, "EXPENSE"); await assertFinanceAccount(accountId); const recurrence = recurrenceSchema.parse(s(fd, "recurrence") || "NONE"); const createdAt = new Date();
  await db.insert(financePayables).values({ id: uid(), title, amountMinor, dueDate: dateKey(s(fd, "dueDate") || todayKey(), "Vencimento"), status: "PENDING", recurrence, categoryId, accountId, paidAt: null, transactionId: null, notes: optionalId(s(fd, "notes")), createdAt, updatedAt: createdAt }); refresh();
}


export async function markFinancePayablePaidAction(payableId: string, paidOn?: string | FormData): Promise<void> {
  await assertAccess(); const [payable] = await db.select().from(financePayables).where(eq(financePayables.id, payableId)).limit(1); if (!payable || payable.status === "PAID") return; if (payable.status === "CANCELED") throw new Error("Conta cancelada não pode ser paga"); const occurredOn = dateKey(formDate(paidOn, "paidOn") ?? todayKey(), "Data de pagamento"); const transactionId = payable.accountId ? uid() : null;
  if (transactionId && payable.accountId) await db.insert(financeTransactions).values({ id: transactionId, type: "EXPENSE", amountMinor: payable.amountMinor, description: payable.title, occurredOn, categoryId: payable.categoryId, subcategoryId: null, accountId: payable.accountId, toAccountId: null, paymentMethod: null, notes: payable.notes, recurrence: "NONE", status: "CLEARED", createdAt: new Date(), updatedAt: new Date() });
  await db.update(financePayables).set({ status: "PAID", paidAt: new Date(), transactionId, updatedAt: new Date() }).where(eq(financePayables.id, payableId));
  if (payable.recurrence !== "NONE") { const nextDue = advanceDate(payable.dueDate, payable.recurrence); const allPayables = await db.select().from(financePayables); const duplicate = allPayables.some((item) => item.id !== payable.id && item.title === payable.title && item.dueDate === nextDue && item.amountMinor === payable.amountMinor && item.recurrence === payable.recurrence); if (!duplicate) await db.insert(financePayables).values({ id: uid(), title: payable.title, amountMinor: payable.amountMinor, dueDate: nextDue, status: "PENDING", recurrence: payable.recurrence, categoryId: payable.categoryId, accountId: payable.accountId, paidAt: null, transactionId: null, notes: payable.notes, createdAt: new Date(), updatedAt: new Date() }); }
  refresh();
}
export async function updateFinancePayableAction(payableId: string, fd: FormData): Promise<void> {
  await assertAccess();
  const [existing] = await db.select().from(financePayables).where(eq(financePayables.id, payableId)).limit(1); if (!existing) throw new Error("Conta a pagar não encontrada");
  const title = clean(s(fd, "title")).slice(0, 240); const amountMinor = safeMoney(money(fd, "amount")); if (!title || amountMinor <= 0) throw new Error("Título e valor obrigatórios");
  const dueDate = dateKey(s(fd, "dueDate") || existing.dueDate, "Vencimento"); const recurrence = recurrenceSchema.parse(s(fd, "recurrence") || existing.recurrence); const categoryId = fd.has("categoryId") ? optionalId(s(fd, "categoryId")) : existing.categoryId; const accountId = fd.has("accountId") ? optionalId(s(fd, "accountId")) : existing.accountId; const notes = fd.has("notes") ? optionalId(s(fd, "notes")) : existing.notes; await assertFinanceCategory(categoryId, "EXPENSE"); await assertFinanceAccount(accountId);
  let transactionId = existing.transactionId;
  if (existing.status === "PAID") {
    if (transactionId) {
      if (!accountId) throw new Error("Faça o estorno antes de remover a conta de pagamento");
      await db.update(financeTransactions).set({ amountMinor, description: title, categoryId, accountId, notes, updatedAt: new Date() }).where(eq(financeTransactions.id, transactionId));
    } else if (accountId) {
      transactionId = uid(); await db.insert(financeTransactions).values({ id: transactionId, type: "EXPENSE", status: "CLEARED", amountMinor, description: title, occurredOn: todayKey(existing.paidAt ?? new Date()), categoryId, subcategoryId: null, accountId, toAccountId: null, paymentMethod: null, notes, recurrence: "NONE", createdAt: new Date(), updatedAt: new Date() });
    }
  }
  await db.update(financePayables).set({ title, amountMinor, dueDate, recurrence, categoryId, accountId, notes, transactionId, updatedAt: new Date() }).where(eq(financePayables.id, payableId)); refresh();
}

export async function cancelFinancePayableAction(payableId: string): Promise<void> {
  await assertAccess(); const [payable] = await db.select().from(financePayables).where(eq(financePayables.id, payableId)).limit(1); if (!payable || payable.status === "CANCELED") return; const transactionId = payable.transactionId; if (payable.status === "PAID" && transactionId) await reverseTransaction(transactionId, todayKey()); await db.update(financePayables).set({ status: "CANCELED", paidAt: null, transactionId: null, updatedAt: new Date() }).where(eq(financePayables.id, payableId)); refresh();
}
export async function deleteFinancePayableAction(payableId: string): Promise<void> {
  await assertAccess(); const [payable] = await db.select().from(financePayables).where(eq(financePayables.id, payableId)).limit(1); if (!payable) return; if (payable.status === "PAID" && payable.transactionId) await reverseTransaction(payable.transactionId, todayKey()); await db.delete(financePayables).where(eq(financePayables.id, payableId)); refresh();
}

// ---------- Contas a receber ----------
export async function createFinanceReceivableAction(fd: FormData): Promise<void> {
  await assertAccess(); const title = clean(s(fd, "title")).slice(0, 240); const amountMinor = safeMoney(money(fd, "amount")); if (!title || amountMinor <= 0) throw new Error("Título e valor obrigatórios"); const accountId = optionalId(s(fd, "accountId")); await assertFinanceAccount(accountId); const recurrence = recurrenceSchema.parse(s(fd, "recurrence") || "NONE"); const createdAt = new Date();
  await db.insert(financeReceivables).values({ id: uid(), title, amountMinor, expectedDate: dateKey(s(fd, "expectedDate") || todayKey(), "Data prevista"), status: "PENDING", recurrence, accountId, receivedAt: null, transactionId: null, notes: optionalId(s(fd, "notes")), createdAt, updatedAt: createdAt }); refresh();
}


export async function markFinanceReceivableReceivedAction(receivableId: string, receivedOn?: string | FormData): Promise<void> {
  await assertAccess(); const [receivable] = await db.select().from(financeReceivables).where(eq(financeReceivables.id, receivableId)).limit(1); if (!receivable || receivable.status === "RECEIVED") return; if (receivable.status === "CANCELED") throw new Error("Receita cancelada não pode ser recebida"); const occurredOn = dateKey(formDate(receivedOn, "receivedOn") ?? todayKey(), "Data de recebimento"); const transactionId = receivable.accountId ? uid() : null;
  if (transactionId && receivable.accountId) await db.insert(financeTransactions).values({ id: transactionId, type: "INCOME", amountMinor: receivable.amountMinor, description: receivable.title, occurredOn, categoryId: null, subcategoryId: null, accountId: receivable.accountId, toAccountId: null, paymentMethod: null, notes: receivable.notes, recurrence: "NONE", status: "CLEARED", createdAt: new Date(), updatedAt: new Date() });
  await db.update(financeReceivables).set({ status: "RECEIVED", receivedAt: new Date(), transactionId, updatedAt: new Date() }).where(eq(financeReceivables.id, receivableId));
  if (receivable.recurrence !== "NONE") { const nextDate = advanceDate(receivable.expectedDate, receivable.recurrence); const allReceivables = await db.select().from(financeReceivables); const duplicate = allReceivables.some((item) => item.id !== receivable.id && item.title === receivable.title && item.expectedDate === nextDate && item.amountMinor === receivable.amountMinor && item.recurrence === receivable.recurrence); if (!duplicate) await db.insert(financeReceivables).values({ id: uid(), title: receivable.title, amountMinor: receivable.amountMinor, expectedDate: nextDate, status: "PENDING", recurrence: receivable.recurrence, accountId: receivable.accountId, receivedAt: null, transactionId: null, notes: receivable.notes, createdAt: new Date(), updatedAt: new Date() }); }
  refresh();
}

export async function updateFinanceReceivableAction(receivableId: string, fd: FormData): Promise<void> {
  await assertAccess(); const [existing] = await db.select().from(financeReceivables).where(eq(financeReceivables.id, receivableId)).limit(1); if (!existing) throw new Error("Conta a receber não encontrada"); const title = clean(s(fd, "title")).slice(0, 240); const amountMinor = safeMoney(money(fd, "amount")); if (!title || amountMinor <= 0) throw new Error("Título e valor obrigatórios");
  const expectedDate = dateKey(s(fd, "expectedDate") || existing.expectedDate, "Data prevista"); const recurrence = recurrenceSchema.parse(s(fd, "recurrence") || existing.recurrence); const accountId = fd.has("accountId") ? optionalId(s(fd, "accountId")) : existing.accountId; const notes = fd.has("notes") ? optionalId(s(fd, "notes")) : existing.notes; await assertFinanceAccount(accountId); let transactionId = existing.transactionId;
  if (existing.status === "RECEIVED") { if (transactionId) { if (!accountId) throw new Error("Faça o estorno antes de remover a conta de recebimento"); await db.update(financeTransactions).set({ amountMinor, description: title, accountId, notes, updatedAt: new Date() }).where(eq(financeTransactions.id, transactionId)); } else if (accountId) { transactionId = uid(); await db.insert(financeTransactions).values({ id: transactionId, type: "INCOME", status: "CLEARED", amountMinor, description: title, occurredOn: todayKey(existing.receivedAt ?? new Date()), categoryId: null, subcategoryId: null, accountId, toAccountId: null, paymentMethod: null, notes, recurrence: "NONE", createdAt: new Date(), updatedAt: new Date() }); } }
  await db.update(financeReceivables).set({ title, amountMinor, expectedDate, recurrence, accountId, notes, transactionId, updatedAt: new Date() }).where(eq(financeReceivables.id, receivableId)); refresh();
}

export async function cancelFinanceReceivableAction(receivableId: string): Promise<void> {
  await assertAccess(); const [receivable] = await db.select().from(financeReceivables).where(eq(financeReceivables.id, receivableId)).limit(1); if (!receivable || receivable.status === "CANCELED") return; const transactionId = receivable.transactionId; if (receivable.status === "RECEIVED" && transactionId) await reverseTransaction(transactionId, todayKey()); await db.update(financeReceivables).set({ status: "CANCELED", receivedAt: null, transactionId: null, updatedAt: new Date() }).where(eq(financeReceivables.id, receivableId)); refresh();
}
export async function deleteFinanceReceivableAction(receivableId: string): Promise<void> {
  await assertAccess(); const [receivable] = await db.select().from(financeReceivables).where(eq(financeReceivables.id, receivableId)).limit(1); if (!receivable) return; if (receivable.status === "RECEIVED" && receivable.transactionId) await reverseTransaction(receivable.transactionId, todayKey()); await db.delete(financeReceivables).where(eq(financeReceivables.id, receivableId)); refresh();
}

// ---------- Orçamentos ----------
function validateMonth(month: string): string { return monthKey(month); }
function nonNegativeMoney(fd: FormData, key: string): number { const value = moneyOrZero(fd, key); if (value < 0) throw new Error("Valor não pode ser negativo"); return safeMoney(value); }

export async function saveFinanceBudgetAction(fd: FormData): Promise<void> {
  await assertAccess(); const month = validateMonth(s(fd, "month") || todayKey().slice(0, 7)); const categoryId = clean(s(fd, "categoryId")); const amountMinor = nonNegativeMoney(fd, "amount"); if (!categoryId) throw new Error("Categoria e valor válido obrigatórios"); await assertFinanceCategory(categoryId, "EXPENSE"); const createdAt = new Date(); await db.insert(financeBudgets).values({ id: uid(), month, categoryId, amountMinor, createdAt, updatedAt: createdAt }).onConflictDoUpdate({ target: [financeBudgets.month, financeBudgets.categoryId], set: { amountMinor, updatedAt: new Date() } }); refresh();
}
export async function saveFinanceTotalBudgetAction(fd: FormData): Promise<void> { await assertAccess(); const month = validateMonth(s(fd, "month") || todayKey().slice(0, 7)); await setFinanceTotalBudget(month, nonNegativeMoney(fd, "amount")); refresh(); }
export async function deleteFinanceBudgetAction(month: string, categoryId: string): Promise<void> { await assertAccess(); await db.delete(financeBudgets).where(and(eq(financeBudgets.month, validateMonth(month)), eq(financeBudgets.categoryId, categoryId))); refresh(); }
export async function deleteFinanceTotalBudgetAction(month: string): Promise<void> { await assertAccess(); await deleteFinanceTotalBudget(validateMonth(month)); refresh(); }

// ---------- Planejamento ----------
const planningKindSchema = z.enum(["GOAL", "RESERVE", "SAVINGS", "PURCHASE", "NET_WORTH"]);
const planningKinds = new Set(["GOAL", "RESERVE", "SAVINGS", "PURCHASE", "NET_WORTH"]);
function planningKind(value: string): "GOAL" | "RESERVE" | "SAVINGS" | "PURCHASE" | "NET_WORTH" { return planningKindSchema.parse(value || "GOAL"); }
function planningTargetDate(value: string): string | null { return value.trim() ? dateKey(value, "Data alvo", true) : null; }

export async function createFinancePlanningAction(fd: FormData): Promise<void> {
  await assertAccess(); const title = clean(s(fd, "title")).slice(0, 240); const targetAmountMinor = safeMoney(money(fd, "targetAmount")); if (!title || targetAmountMinor <= 0) throw new Error("Título e valor obrigatórios"); const currentAmountMinor = safeMoney(moneyOrZero(fd, "currentAmount")); if (currentAmountMinor < 0) throw new Error("Valor atual não pode ser negativo"); const createdAt = new Date(); const kind = planningKind(s(fd, "kind")); if (!planningKinds.has(kind)) throw new Error("Tipo inválido");
  await db.insert(financePlanning).values({ id: uid(), kind, title, targetAmountMinor, currentAmountMinor, targetDate: planningTargetDate(s(fd, "targetDate")), notes: optionalId(s(fd, "notes")), createdAt, updatedAt: createdAt }); refresh();
}
export async function updateFinancePlanningAction(planningId: string, fd: FormData): Promise<void> {
  await assertAccess(); const title = clean(s(fd, "title")).slice(0, 240); const targetAmountMinor = safeMoney(money(fd, "targetAmount")); const currentAmountMinor = safeMoney(moneyOrZero(fd, "currentAmount")); if (!title || targetAmountMinor <= 0) throw new Error("Título e valor obrigatórios"); if (currentAmountMinor < 0) throw new Error("Valor atual não pode ser negativo");
  await db.update(financePlanning).set({ kind: planningKind(s(fd, "kind") || "GOAL"), title, targetAmountMinor, currentAmountMinor, targetDate: planningTargetDate(s(fd, "targetDate")), notes: optionalId(s(fd, "notes")), updatedAt: new Date() }).where(eq(financePlanning.id, planningId)); refresh();
}
export async function deleteFinancePlanningAction(planningId: string): Promise<void> { await assertAccess(); await db.delete(financePlanning).where(eq(financePlanning.id, planningId)); refresh(); }
