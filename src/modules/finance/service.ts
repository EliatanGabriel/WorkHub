import { and, asc, desc, eq } from "drizzle-orm";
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
  spaceSettings,
} from "@/lib/db/schema";
import { addDaysKey, advanceDate, todayKey } from "@/modules/personal/service";
import { cardInstallmentDueDate } from "./card-dates";
import { ensureFinanceCompleteSchema } from "./schema-repair";

export type FinanceTransactionStatus = "PENDING" | "CLEARED" | "RECONCILED" | "CANCELED";
export type FinanceTransactionType = "INCOME" | "EXPENSE" | "TRANSFER";
export type FinanceRecurrence = "NONE" | "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
export type FinancePeriod = "THIS_MONTH" | "LAST_MONTH" | "LAST_3_MONTHS" | "LAST_6_MONTHS" | "THIS_YEAR" | "CUSTOM";

export type FinanceTransaction = typeof financeTransactions.$inferSelect;
export type FinanceAccount = typeof financeAccounts.$inferSelect & { currentBalanceMinor: number };
export type FinanceCategory = typeof financeCategories.$inferSelect;
export type FinanceSubcategory = typeof financeSubcategories.$inferSelect;
export type FinanceCard = typeof financeCards.$inferSelect;
export type FinanceCardPurchase = typeof financeCardPurchases.$inferSelect;
export type FinanceCardInstallment = typeof financeCardInstallments.$inferSelect;
export type FinancePayable = typeof financePayables.$inferSelect;
export type FinanceReceivable = typeof financeReceivables.$inferSelect;
export type FinancePlanningItem = typeof financePlanning.$inferSelect;
export type FinanceBudget = typeof financeBudgets.$inferSelect;

export type FinanceTransactionView = FinanceTransaction & {
  accountName?: string;
  toAccountName?: string;
  categoryName?: string;
  subcategoryName?: string;
  isReversal?: boolean;
  reversalOfId?: string | null;
};

export type FinanceTransactionFilters = {
  from?: string;
  to?: string;
  type?: string;
  categoryId?: string;
  subcategoryId?: string;
  accountId?: string;
  status?: string;
  q?: string;
};

export function isEffectiveTransaction(transaction: { status?: string | null }): boolean {
  return transaction.status !== "CANCELED" && transaction.status !== "PENDING";
}

export function safeIntegerMinor(value: number): number { return Number.isSafeInteger(value) ? value : 0; }

// ---------- Categorias ----------
async function seedCategories(): Promise<void> {
  const existing = await db.select({ id: financeCategories.id }).from(financeCategories).limit(1);
  if (existing.length) return;
  const seeds = [
    { name: "Receitas", kind: "INCOME" as const },
    { name: "Alimentação", kind: "EXPENSE" as const },
    { name: "Transporte", kind: "EXPENSE" as const },
    { name: "Moradia", kind: "EXPENSE" as const },
    { name: "Saúde", kind: "EXPENSE" as const },
    { name: "Educação", kind: "EXPENSE" as const },
    { name: "Lazer", kind: "EXPENSE" as const },
    { name: "Assinaturas", kind: "EXPENSE" as const },
    { name: "Outros", kind: "BOTH" as const },
  ];
  for (const category of seeds) {
    await db.insert(financeCategories).values({ id: crypto.randomUUID(), name: category.name, kind: category.kind, color: "#f4511e", createdAt: new Date() }).onConflictDoNothing();
  }
}

export async function listFinanceCategories(): Promise<FinanceCategory[]> {
  await seedCategories();
  return db.select().from(financeCategories).orderBy(asc(financeCategories.name));
}

export async function listFinanceSubcategories(categoryId?: string): Promise<FinanceSubcategory[]> {
  const query = db.select().from(financeSubcategories);
  return categoryId
    ? query.where(eq(financeSubcategories.categoryId, categoryId)).orderBy(asc(financeSubcategories.name))
    : query.orderBy(asc(financeSubcategories.name));
}

// ---------- Contas ----------
export async function listFinanceAccounts(): Promise<FinanceAccount[]> {
  const accounts = await db.select().from(financeAccounts).orderBy(asc(financeAccounts.name));
  const transactions = await db.select().from(financeTransactions);
  return accounts.map((account) => {
    let currentBalanceMinor = account.initialBalanceMinor;
    for (const transaction of transactions) {
      if (!isEffectiveTransaction(transaction)) continue;
      if (transaction.accountId === account.id) {
        if (transaction.type === "INCOME") currentBalanceMinor += transaction.amountMinor;
        if (transaction.type === "EXPENSE") currentBalanceMinor -= transaction.amountMinor;
        if (transaction.type === "TRANSFER") currentBalanceMinor -= transaction.amountMinor;
      }
      if (transaction.type === "TRANSFER" && transaction.toAccountId === account.id) currentBalanceMinor += transaction.amountMinor;
    }
    return { ...account, currentBalanceMinor };
  });
}

export async function getFinanceAccount(accountId: string): Promise<FinanceAccount | null> {
  const accounts = await listFinanceAccounts();
  return accounts.find((account) => account.id === accountId) ?? null;
}

// ---------- Lançamentos ----------
export async function listFinanceTransactions(filters: FinanceTransactionFilters = {}): Promise<FinanceTransactionView[]> {
  const [transactions, accounts, categories, subcategories] = await Promise.all([
    db.select().from(financeTransactions).orderBy(desc(financeTransactions.occurredOn), desc(financeTransactions.createdAt)),
    db.select().from(financeAccounts),
    db.select().from(financeCategories),
    db.select().from(financeSubcategories),
  ]);
  const query = filters.q?.toLowerCase();
  return transactions
    .filter((transaction) =>
      (!filters.from || transaction.occurredOn >= filters.from) &&
      (!filters.to || transaction.occurredOn <= filters.to) &&
      (!filters.type || transaction.type === filters.type) &&
      (!filters.categoryId || transaction.categoryId === filters.categoryId) &&
      (!filters.subcategoryId || transaction.subcategoryId === filters.subcategoryId) &&
      (!filters.accountId || transaction.accountId === filters.accountId || transaction.toAccountId === filters.accountId) &&
      (!filters.status || transaction.status === filters.status) &&
      (!query || `${transaction.description} ${transaction.notes ?? ""}`.toLowerCase().includes(query)))
    .map((transaction) => ({
      ...transaction,
      accountName: accounts.find((account) => account.id === transaction.accountId)?.name,
      toAccountName: accounts.find((account) => account.id === transaction.toAccountId)?.name,
      categoryName: categories.find((category) => category.id === transaction.categoryId)?.name,
      subcategoryName: subcategories.find((subcategory) => subcategory.id === transaction.subcategoryId)?.name,
      isReversal: Boolean(transaction.reversalOfId),
    }));
}

export async function getFinanceTransaction(transactionId: string): Promise<FinanceTransaction | null> {
  const [transaction] = await db.select().from(financeTransactions).where(eq(financeTransactions.id, transactionId)).limit(1);
  return transaction ?? null;
}

// ---------- Períodos ----------
function lastDay(year: number, month: number): number { return new Date(Date.UTC(year, month, 0, 12)).getUTCDate(); }
function keyForMonth(key: string, monthOffset: number): string {
  let year = Number(key.slice(0, 4));
  let month = Number(key.slice(5, 7)) + monthOffset;
  while (month < 1) { year -= 1; month += 12; }
  while (month > 12) { year += 1; month -= 12; }
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function getFinancePeriodRange(period: FinancePeriod = "THIS_MONTH", key = todayKey(), customFrom?: string, customTo?: string): { from: string; to: string } {
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(5, 7));
  const monthKey = key.slice(0, 7);
  const monthStart = `${monthKey}-01`;
  if (period === "CUSTOM") return { from: customFrom || monthStart, to: customTo || key };
  if (period === "THIS_MONTH") return { from: monthStart, to: `${monthKey}-${String(lastDay(year, month)).padStart(2, "0")}` };
  if (period === "LAST_MONTH") {
    const previous = keyForMonth(key, -1);
    const [y, m] = previous.split("-").map(Number);
    return { from: `${previous}-01`, to: `${previous}-${String(lastDay(y, m)).padStart(2, "0")}` };
  }
  if (period === "LAST_3_MONTHS") return { from: `${keyForMonth(key, -2)}-01`, to: key };
  if (period === "LAST_6_MONTHS") return { from: `${keyForMonth(key, -5)}-01`, to: key };
  if (period === "THIS_YEAR") return { from: `${year}-01-01`, to: `${year}-12-31` };
  return { from: monthStart, to: key };
}

// ---------- Dashboard ----------
function pendingPayableView(payable: FinancePayable, today: string) { return payable.status === "PENDING" ? { ...payable, ...payableAlert(payable.dueDate, today) } : payable; }
function pendingReceivableView(receivable: FinanceReceivable, today: string) { return receivable.status === "PENDING" ? { ...receivable, ...receivableAlert(receivable.expectedDate, today) } : receivable; }

export async function getFinanceDashboard(period: FinancePeriod = "THIS_MONTH", customFrom?: string, customTo?: string) {
  await ensureFinanceCompleteSchema();
  const key = todayKey();
  const { from, to } = getFinancePeriodRange(period, key, customFrom, customTo);
  const [accounts, transactions, payables, receivables, planning, categories] = await Promise.all([
    listFinanceAccounts(),
    listFinanceTransactions({ from, to }),
    db.select().from(financePayables),
    db.select().from(financeReceivables),
    db.select().from(financePlanning),
    listFinanceCategories(),
  ]);
  const effective = transactions.filter(isEffectiveTransaction);
  const income = effective.filter((transaction) => transaction.type === "INCOME").reduce((sum, transaction) => sum + transaction.amountMinor, 0);
  const expenses = effective.filter((transaction) => transaction.type === "EXPENSE").reduce((sum, transaction) => sum + transaction.amountMinor, 0);
  const pendingPayables = payables.filter((payable) => payable.status === "PENDING").sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map((payable) => pendingPayableView(payable, key));
  const pendingReceivables = receivables.filter((receivable) => receivable.status === "PENDING").sort((a, b) => a.expectedDate.localeCompare(b.expectedDate)).map((receivable) => pendingReceivableView(receivable, key));
  const categoryMap = new Map(categories.map((category) => [category.id, category.name]));
  const expensesByCategoryMap = new Map<string, number>();
  for (const transaction of effective.filter((item) => item.type === "EXPENSE")) {
    const name = transaction.categoryName ?? (transaction.categoryId ? categoryMap.get(transaction.categoryId) ?? "Sem categoria" : "Sem categoria");
    expensesByCategoryMap.set(name, (expensesByCategoryMap.get(name) ?? 0) + transaction.amountMinor);
  }
  const balanceTimeline = [] as { date: string; income: number; expenses: number }[];
  for (const transaction of effective) {
    if (transaction.type === "TRANSFER") continue;
    let bucket = balanceTimeline.find((item) => item.date === transaction.occurredOn);
    if (!bucket) { bucket = { date: transaction.occurredOn, income: 0, expenses: 0 }; balanceTimeline.push(bucket); }
    if (transaction.type === "INCOME") bucket.income += transaction.amountMinor;
    if (transaction.type === "EXPENSE") bucket.expenses += transaction.amountMinor;
  }
  balanceTimeline.sort((a, b) => a.date.localeCompare(b.date));
  const overduePayables = pendingPayables.filter((payable) => payable.dueDate < key);
  const overdueReceivables = pendingReceivables.filter((receivable) => receivable.expectedDate < key);
  const accountsBalanceMinor = accounts.reduce((sum, account) => sum + account.currentBalanceMinor, 0);
  const pendingPayablesMinor = pendingPayables.reduce((sum, payable) => sum + payable.amountMinor, 0);
  const pendingReceivablesMinor = pendingReceivables.reduce((sum, receivable) => sum + receivable.amountMinor, 0);
  return {
    period,
    from,
    to,
    month: key.slice(0, 7),
    totalBalanceMinor: accountsBalanceMinor,
    incomeMinor: income,
    expensesMinor: expenses,
    resultMinor: income - expenses,
    totalPayablesMinor: pendingPayablesMinor,
    totalReceivablesMinor: pendingReceivablesMinor,
    pendingPayables,
    pendingReceivables,
    upcomingPayables: pendingPayables.slice(0, 6),
    payableAlerts: pendingPayables.filter((payable) => payable.dueDate <= addDaysKey(key, 7)),
    receivableAlerts: pendingReceivables.filter((receivable) => receivable.expectedDate <= addDaysKey(key, 7)),
    overduePayables,
    overdueReceivables,
    periodPayables: pendingPayables.filter((payable) => payable.dueDate >= from && payable.dueDate <= to),
    periodReceivables: pendingReceivables.filter((receivable) => receivable.expectedDate >= from && receivable.expectedDate <= to),
    accounts,
    transactions: transactions.slice(0, 8),
    planning,
    savedMinor: planning.filter((item) => item.kind !== "GOAL").reduce((sum, item) => sum + item.currentAmountMinor, 0),
    expensesByCategory: [...expensesByCategoryMap.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
    balanceTimeline,
    incomeVsExpenses: [{ name: "Receitas", value: income }, { name: "Despesas", value: expenses }],
    netWorthMinor: accountsBalanceMinor + pendingReceivablesMinor - pendingPayablesMinor,
    accountsBalanceMinor,
  };
}

// ---------- Cartões ----------
export type FinanceInvoice = {
  dueDate: string;
  amountMinor: number;
  paidMinor: number;
  pendingMinor: number;
  unpaidMinor: number;
  cancelledMinor: number;
  activeAmountMinor: number;
  remainingMinor: number;
  installments: FinanceCardInstallment[];
  status: string;
  paymentTransactionIds: string[];
  paidAt: Date | null;
  isOverdue: boolean;
  isClosed: boolean;
  isPaid: boolean;
};

export async function listFinanceCards() {
  const [cards, installments, purchases, key] = await Promise.all([
    db.select().from(financeCards).orderBy(asc(financeCards.name)),
    db.select().from(financeCardInstallments),
    db.select().from(financeCardPurchases),
    Promise.resolve(todayKey()),
  ]);
  return cards.map((card) => {
    const cardInstallments = installments.filter((installment) => installment.cardId === card.id);
    const unpaid = cardInstallments.filter((installment) => installment.status === "PENDING" || installment.status === "CLOSED");
    const pending = cardInstallments.filter((installment) => installment.status === "PENDING");
    const purchasesTotal = purchases.filter((purchase) => purchase.cardId === card.id).reduce((sum, purchase) => sum + purchase.amountMinor, 0);
    const invoices = new Map<string, FinanceInvoice>();
    for (const installment of cardInstallments) {
      const invoice = invoices.get(installment.dueDate) ?? {
        dueDate: installment.dueDate,
        amountMinor: 0,
        paidMinor: 0,
        pendingMinor: 0,
        unpaidMinor: 0,
        cancelledMinor: 0,
        activeAmountMinor: 0,
        remainingMinor: 0,
        installments: [],
        status: "PENDING",
        paymentTransactionIds: [],
        paidAt: null,
        isOverdue: false,
        isClosed: false,
        isPaid: false,
      };
      invoice.amountMinor += installment.amountMinor;
      if (installment.status === "PAID") invoice.paidMinor += installment.amountMinor;
      if (installment.status === "PENDING") invoice.pendingMinor += installment.amountMinor;
      if (installment.status === "PENDING" || installment.status === "CLOSED") invoice.unpaidMinor += installment.amountMinor;
      if (installment.status === "CANCELED") invoice.cancelledMinor += installment.amountMinor;
      if (installment.status !== "CANCELED") invoice.activeAmountMinor += installment.amountMinor;
      if (installment.paymentTransactionId && !invoice.paymentTransactionIds.includes(installment.paymentTransactionId)) invoice.paymentTransactionIds.push(installment.paymentTransactionId);
      if (installment.paidAt && (!invoice.paidAt || installment.paidAt > invoice.paidAt)) invoice.paidAt = installment.paidAt;
      invoice.installments.push(installment);
      invoices.set(installment.dueDate, invoice);
    }
    for (const invoice of invoices.values()) {
      invoice.installments.sort((a, b) => a.installmentNumber - b.installmentNumber || a.purchaseId.localeCompare(b.purchaseId));
      invoice.remainingMinor = invoice.unpaidMinor;
      const active = invoice.installments.filter((installment) => installment.status !== "CANCELED");
      if (active.length === 0) invoice.status = "CANCELED";
      else if (active.every((installment) => installment.status === "PAID")) invoice.status = "PAID";
      else if (invoice.installments.some((installment) => installment.status === "CLOSED")) invoice.status = invoice.paidMinor > 0 ? "PARTIAL" : "CLOSED";
      else if (invoice.paidMinor > 0) invoice.status = "PARTIAL";
      else invoice.status = "PENDING";
      invoice.isOverdue = invoice.unpaidMinor > 0 && invoice.dueDate < key;
      invoice.isClosed = invoice.installments.some((installment) => installment.status === "CLOSED");
      invoice.isPaid = invoice.status === "PAID";
    }
    const usedMinor = unpaid.reduce((sum, installment) => sum + installment.amountMinor, 0);
    const cardPurchases = purchases.filter((purchase) => purchase.cardId === card.id).sort((a, b) => b.purchasedOn.localeCompare(a.purchasedOn));
    return {
      ...card,
      pendingAmountMinor: pending.reduce((sum, installment) => sum + installment.amountMinor, 0),
      unpaidAmountMinor: usedMinor,
      usedMinor,
      availableMinor: Math.max(0, card.limitMinor - usedMinor),
      purchasesTotal,
      activePurchasesTotal: purchasesTotal,
      purchases: cardPurchases,
      invoices: [...invoices.values()].sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    };
  });
}

export async function listFinancePlanning(): Promise<FinancePlanningItem[]> { return db.select().from(financePlanning).orderBy(desc(financePlanning.createdAt)); }

// ---------- Contas a pagar / receber ----------
function daysBetween(from: string, to: string): number {
  const a = new Date(`${from}T12:00:00Z`).getTime();
  const b = new Date(`${to}T12:00:00Z`).getTime();
  return Math.round((b - a) / 86_400_000);
}
function payableAlert(date: string, today: string) {
  const daysUntilDue = daysBetween(today, date);
  return { daysUntilDue, isOverdue: daysUntilDue < 0, isDueSoon: daysUntilDue >= 0 && daysUntilDue <= 7, alert: daysUntilDue < 0 ? "OVERDUE" : daysUntilDue <= 3 ? "DUE_SOON" : daysUntilDue <= 7 ? "UPCOMING" : "NONE" };
}
function receivableAlert(date: string, today: string) { return payableAlert(date, today); }

export async function listFinancePayables(filters: { status?: string; q?: string; from?: string; to?: string } = {}) {
  const [rows, transactions, key] = await Promise.all([db.select().from(financePayables).orderBy(asc(financePayables.dueDate)), db.select().from(financeTransactions), Promise.resolve(todayKey())]);
  const query = filters.q?.toLowerCase();
  return rows
    .filter((row) => (!filters.status || row.status === filters.status) && (!query || `${row.title} ${row.notes ?? ""}`.toLowerCase().includes(query)) && (!filters.from || row.dueDate >= filters.from) && (!filters.to || row.dueDate <= filters.to))
    .map((row) => {
      const payment = transactions.find((transaction) => transaction.id === row.transactionId);
      const reversal = payment ? transactions.find((transaction) => transaction.reversalOfId === payment.id) : null;
      const history = [
        { type: "CREATED", at: row.createdAt, note: "Conta a pagar criada" },
        ...(row.paidAt ? [{ type: "PAID", at: row.paidAt, note: "Pagamento registrado" }] : []),
        ...(payment ? [{ type: "TRANSACTION", at: payment.createdAt, note: payment.description }] : []),
        ...(reversal ? [{ type: "REVERSAL", at: reversal.createdAt, note: reversal.description }] : []),
        ...(row.status === "CANCELED" ? [{ type: "CANCELED", at: row.updatedAt, note: "Conta cancelada" }] : []),
      ].sort((a, b) => b.at.getTime() - a.at.getTime());
      return { ...row, ...(row.status === "PENDING" ? payableAlert(row.dueDate, key) : { daysUntilDue: daysBetween(key, row.dueDate), isOverdue: false, isDueSoon: false, alert: "NONE" }), history };
    });
}

export async function listFinanceReceivables(filters: { status?: string; q?: string; from?: string; to?: string } = {}) {
  const [rows, transactions, key] = await Promise.all([db.select().from(financeReceivables).orderBy(asc(financeReceivables.expectedDate)), db.select().from(financeTransactions), Promise.resolve(todayKey())]);
  const query = filters.q?.toLowerCase();
  return rows
    .filter((row) => (!filters.status || row.status === filters.status) && (!query || `${row.title} ${row.notes ?? ""}`.toLowerCase().includes(query)) && (!filters.from || row.expectedDate >= filters.from) && (!filters.to || row.expectedDate <= filters.to))
    .map((row) => {
      const payment = transactions.find((transaction) => transaction.id === row.transactionId);
      const reversal = payment ? transactions.find((transaction) => transaction.reversalOfId === payment.id) : null;
      const history = [
        { type: "CREATED", at: row.createdAt, note: "Conta a receber criada" },
        ...(row.receivedAt ? [{ type: "RECEIVED", at: row.receivedAt, note: "Recebimento registrado" }] : []),
        ...(payment ? [{ type: "TRANSACTION", at: payment.createdAt, note: payment.description }] : []),
        ...(reversal ? [{ type: "REVERSAL", at: reversal.createdAt, note: reversal.description }] : []),
        ...(row.status === "CANCELED" ? [{ type: "CANCELED", at: row.updatedAt, note: "Conta cancelada" }] : []),
      ].sort((a, b) => b.at.getTime() - a.at.getTime());
      return { ...row, ...(row.status === "PENDING" ? receivableAlert(row.expectedDate, key) : { daysUntilDue: daysBetween(key, row.expectedDate), isOverdue: false, isDueSoon: false, alert: "NONE" }), history };
    });
}

// ---------- Orçamentos ----------
function totalBudgetKey(month: string): string { return `budget.total.${month}`; }
function validMonth(month: string): boolean { return /^\d{4}-\d{2}$/.test(month) && Number(month.slice(5, 7)) >= 1 && Number(month.slice(5, 7)) <= 12; }
function percent(spentMinor: number, amountMinor: number): number { return Math.min(999, Math.round((spentMinor / Math.max(1, amountMinor)) * 100)); }
function budgetAlert(valuePercent: number): "OK" | "WARNING" | "EXCEEDED" { return valuePercent >= 100 ? "EXCEEDED" : valuePercent >= 80 ? "WARNING" : "OK"; }

export async function listFinanceBudgets(month = todayKey().slice(0, 7)) {
  if (!validMonth(month)) throw new Error("Mês inválido");
  const budgets = await db.select().from(financeBudgets).where(eq(financeBudgets.month, month));
  const categories = await db.select().from(financeCategories);
  const start = `${month}-01`;
  const [y, m] = month.split("-").map(Number);
  const end = `${month}-${String(lastDay(y, m)).padStart(2, "0")}`;
  const transactions = (await listFinanceTransactions({ from: start, to: end, type: "EXPENSE" })).filter(isEffectiveTransaction);
  return budgets.map((budget) => {
    const spentMinor = transactions.filter((transaction) => transaction.categoryId === budget.categoryId).reduce((sum, transaction) => sum + transaction.amountMinor, 0);
    const valuePercent = percent(spentMinor, budget.amountMinor);
    return {
      ...budget,
      categoryName: categories.find((category) => category.id === budget.categoryId)?.name ?? "Categoria",
      spentMinor,
      remainingMinor: budget.amountMinor - spentMinor,
      percent: valuePercent,
      alert: budgetAlert(valuePercent),
    };
  }).sort((a, b) => a.categoryName.localeCompare(b.categoryName));
}

export async function getFinanceTotalBudget(month = todayKey().slice(0, 7)): Promise<number> {
  if (!validMonth(month)) throw new Error("Mês inválido");
  const settings = await db.select().from(spaceSettings);
  const found = settings.find((setting) => setting.spaceId === "finance" && setting.key === totalBudgetKey(month));
  return typeof found?.value === "number" && Number.isSafeInteger(found.value) ? found.value : 0;
}

export async function setFinanceTotalBudget(month: string, amountMinor: number): Promise<void> {
  if (!validMonth(month) || !Number.isSafeInteger(amountMinor) || amountMinor < 0) throw new Error("Orçamento total inválido");
  const key = totalBudgetKey(month);
  await db.insert(spaceSettings).values({ spaceId: "finance", key, value: amountMinor, updatedAt: new Date() }).onConflictDoUpdate({ target: [spaceSettings.spaceId, spaceSettings.key], set: { value: amountMinor, updatedAt: new Date() } });
}

export async function deleteFinanceTotalBudget(month: string): Promise<void> {
  if (!validMonth(month)) throw new Error("Mês inválido");
  await db.delete(spaceSettings).where(and(eq(spaceSettings.spaceId, "finance"), eq(spaceSettings.key, totalBudgetKey(month))));
}

export async function getFinanceBudgetOverview(month = todayKey().slice(0, 7)) {
  if (!validMonth(month)) throw new Error("Mês inválido");
  const [categoryBudgets, totalBudgetMinor] = await Promise.all([listFinanceBudgets(month), getFinanceTotalBudget(month)]);
  const start = `${month}-01`;
  const [year, monthNumber] = month.split("-").map(Number);
  const end = `${month}-${String(lastDay(year, monthNumber)).padStart(2, "0")}`;
  const transactions = (await listFinanceTransactions({ from: start, to: end, type: "EXPENSE" })).filter(isEffectiveTransaction);
  const totalSpentMinor = transactions.reduce((sum, transaction) => sum + transaction.amountMinor, 0);
  const totalPercent = percent(totalSpentMinor, totalBudgetMinor);
  return {
    month,
    categoryBudgets,
    budgets: categoryBudgets,
    totalBudgetMinor,
    totalSpentMinor,
    totalRemainingMinor: totalBudgetMinor - totalSpentMinor,
    totalPercent,
    totalAlert: budgetAlert(totalPercent),
    totalConfigured: totalBudgetMinor > 0,
  };
}

// ---------- Relatórios ----------
export type FinanceReportFilters = {
  type?: string;
  categoryId?: string;
  subcategoryId?: string;
  accountId?: string;
  status?: string;
  q?: string;
};

function emptyMonthly() { return { income: 0, expenses: 0 }; }

export async function getFinanceReport(from: string, to: string, filters: FinanceReportFilters = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) throw new Error("Período inválido");
  const baseFilters = { ...filters, from, to };
  const transactions = (await listFinanceTransactions(baseFilters)).filter(isEffectiveTransaction);
  const incomeMinor = transactions.filter((transaction) => transaction.type === "INCOME").reduce((sum, transaction) => sum + transaction.amountMinor, 0);
  const expensesMinor = transactions.filter((transaction) => transaction.type === "EXPENSE").reduce((sum, transaction) => sum + transaction.amountMinor, 0);
  const resultMinor = incomeMinor - expensesMinor;

  const expensesByCategoryMap = new Map<string, number>();
  const expensesBySubcategoryMap = new Map<string, number>();
  const incomeByCategoryMap = new Map<string, number>();
  const expensesByAccountMap = new Map<string, number>();
  for (const transaction of transactions) {
    if (transaction.type === "EXPENSE") {
      const category = transaction.categoryName ?? "Sem categoria";
      const subcategory = transaction.subcategoryName ?? "Sem subcategoria";
      expensesByCategoryMap.set(category, (expensesByCategoryMap.get(category) ?? 0) + transaction.amountMinor);
      expensesBySubcategoryMap.set(`${category} / ${subcategory}`, (expensesBySubcategoryMap.get(`${category} / ${subcategory}`) ?? 0) + transaction.amountMinor);
      const account = transaction.accountName ?? "Sem conta";
      expensesByAccountMap.set(account, (expensesByAccountMap.get(account) ?? 0) + transaction.amountMinor);
    }
    if (transaction.type === "INCOME") {
      const category = transaction.categoryName ?? "Sem categoria";
      incomeByCategoryMap.set(category, (incomeByCategoryMap.get(category) ?? 0) + transaction.amountMinor);
    }
  }
  const mapEntries = (map: Map<string, number>) => [...map.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

  const byDay = new Map<string, { income: number; expenses: number }>();
  for (const transaction of transactions) {
    if (transaction.type === "TRANSFER") continue;
    const current = byDay.get(transaction.occurredOn) ?? emptyMonthly();
    if (transaction.type === "INCOME") current.income += transaction.amountMinor;
    if (transaction.type === "EXPENSE") current.expenses += transaction.amountMinor;
    byDay.set(transaction.occurredOn, current);
  }
  const days = Math.max(1, daysBetween(from, to) + 1);
  const previousFrom = addDaysKey(from, -days);
  const previousTo = addDaysKey(from, -1);
  const previous = (await listFinanceTransactions({ ...filters, from: previousFrom, to: previousTo })).filter(isEffectiveTransaction);
  const previousIncome = previous.filter((transaction) => transaction.type === "INCOME").reduce((sum, transaction) => sum + transaction.amountMinor, 0);
  const previousExpenses = previous.filter((transaction) => transaction.type === "EXPENSE").reduce((sum, transaction) => sum + transaction.amountMinor, 0);
  const previousResult = previousIncome - previousExpenses;
  const change = (currentValue: number, previousValue: number) => previousValue === 0 ? (currentValue === 0 ? 0 : null) : Math.round(((currentValue - previousValue) / Math.abs(previousValue)) * 100);
  const comparison = {
    previousFrom,
    previousTo,
    incomeMinor,
    previousIncomeMinor: previousIncome,
    expensesMinor,
    previousExpensesMinor: previousExpenses,
    resultMinor,
    previousResultMinor: previousResult,
    incomeDeltaMinor: incomeMinor - previousIncome,
    expensesDeltaMinor: expensesMinor - previousExpenses,
    resultDeltaMinor: resultMinor - previousResult,
    incomeChangePercent: change(incomeMinor, previousIncome),
    expensesChangePercent: change(expensesMinor, previousExpenses),
    resultChangePercent: change(resultMinor, previousResult),
  };

  // Evolução diária do saldo consolidado; transferências entre contas não alteram o patrimônio total.
  const [accounts, allTransactions] = await Promise.all([db.select().from(financeAccounts), db.select().from(financeTransactions)]);
  const initialTotal = accounts.reduce((sum, account) => sum + account.initialBalanceMinor, 0);
  function apply(total: number, transaction: FinanceTransaction): number {
    if (!isEffectiveTransaction(transaction) || transaction.type === "TRANSFER") return total;
    if (transaction.type === "INCOME") return total + transaction.amountMinor;
    if (transaction.type === "EXPENSE") return total - transaction.amountMinor;
    return total;
  }
  const beforePeriod = allTransactions.filter((transaction) => transaction.occurredOn < from).sort((a, b) => a.occurredOn.localeCompare(b.occurredOn));
  let runningBalance = beforePeriod.reduce(apply, initialTotal);
  const withinPeriod = allTransactions.filter((transaction) => transaction.occurredOn >= from && transaction.occurredOn <= to).sort((a, b) => a.occurredOn.localeCompare(b.occurredOn));
  const balanceEvolution: { date: string; balanceMinor: number }[] = [];
  for (let date = from; date <= to; date = addDaysKey(date, 1)) {
    for (const transaction of withinPeriod.filter((item) => item.occurredOn === date)) runningBalance = apply(runningBalance, transaction);
    balanceEvolution.push({ date, balanceMinor: runningBalance });
    if (balanceEvolution.length > 3660) break;
  }

  const monthlyMap = new Map<string, { income: number; expenses: number }>();
  for (const transaction of transactions) {
    if (transaction.type === "TRANSFER") continue;
    const month = transaction.occurredOn.slice(0, 7);
    const current = monthlyMap.get(month) ?? emptyMonthly();
    if (transaction.type === "INCOME") current.income += transaction.amountMinor;
    if (transaction.type === "EXPENSE") current.expenses += transaction.amountMinor;
    monthlyMap.set(month, current);
  }
  const monthlyComparison = [...monthlyMap.entries()].map(([month, value]) => ({ month, incomeMinor: value.income, expensesMinor: value.expenses, resultMinor: value.income - value.expenses, income: value.income, expenses: value.expenses, result: value.income - value.expenses })).sort((a, b) => a.month.localeCompare(b.month));

  const budgetMonth = from.slice(0, 7);
  const budgetOverview = await getFinanceBudgetOverview(budgetMonth);
  const budgetVsRealized = [
    { categoryName: "Orçamento total", plannedMinor: budgetOverview.totalBudgetMinor, realizedMinor: budgetOverview.totalSpentMinor, remainingMinor: budgetOverview.totalRemainingMinor, percent: budgetOverview.totalPercent, scope: "TOTAL" },
    ...budgetOverview.categoryBudgets.map((budget) => ({ categoryName: budget.categoryName, plannedMinor: budget.amountMinor, realizedMinor: budget.spentMinor, remainingMinor: budget.remainingMinor, percent: budget.percent, scope: "CATEGORY" })),
  ];

  return {
    from,
    to,
    incomeMinor,
    expensesMinor,
    resultMinor,
    previousIncomeMinor: previousIncome,
    previousExpensesMinor: previousExpenses,
    previousResultMinor: previousResult,
    previousFrom,
    previousTo,
    comparison,
    incomeVsExpenses: [{ name: "Receitas", value: incomeMinor }, { name: "Despesas", value: expensesMinor }],
    expensesByCategory: mapEntries(expensesByCategoryMap),
    expensesBySubcategory: mapEntries(expensesBySubcategoryMap),
    incomeByCategory: mapEntries(incomeByCategoryMap),
    expensesByAccount: mapEntries(expensesByAccountMap),
    monthlyEvolution: [...byDay.entries()].map(([date, value]) => ({ date, ...value, result: value.income - value.expenses })).sort((a, b) => a.date.localeCompare(b.date)),
    balanceEvolution,
    monthlyComparison,
    budgetVsRealized,
    budget: budgetOverview,
    transactions,
  };
}

export async function getFinanceAnnualSummary(year = Number(todayKey().slice(0, 4))) {
  const safeYear = Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : Number(todayKey().slice(0, 4));
  const from = `${safeYear}-01-01`;
  const to = `${safeYear}-12-31`;
  const transactions = (await listFinanceTransactions({ from, to })).filter(isEffectiveTransaction);
  const months = Array.from({ length: 12 }, (_, i) => {
    const month = `${safeYear}-${String(i + 1).padStart(2, "0")}`;
    const rows = transactions.filter((t) => t.occurredOn.startsWith(month) && t.type !== "TRANSFER");
    const income = rows.filter((t) => t.type === "INCOME").reduce((s, t) => s + t.amountMinor, 0);
    const expenses = rows.filter((t) => t.type === "EXPENSE").reduce((s, t) => s + t.amountMinor, 0);
    return { month, label: new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(new Date(Date.UTC(safeYear, i, 1, 12))).replace(".", ""), incomeMinor: income, expensesMinor: expenses, resultMinor: income - expenses };
  });
  const incomeMinor = months.reduce((s, m) => s + m.incomeMinor, 0);
  const expensesMinor = months.reduce((s, m) => s + m.expensesMinor, 0);
  const expensesByCategoryMap = new Map<string, number>();
  for (const t of transactions.filter((t) => t.type === "EXPENSE")) {
    const name = t.categoryName ?? "Sem categoria";
    expensesByCategoryMap.set(name, (expensesByCategoryMap.get(name) ?? 0) + t.amountMinor);
  }
  return {
    year: safeYear,
    from,
    to,
    months,
    incomeMinor,
    expensesMinor,
    resultMinor: incomeMinor - expensesMinor,
    averageMonthlyExpenseMinor: Math.round(expensesMinor / 12),
    averageMonthlyIncomeMinor: Math.round(incomeMinor / 12),
    bestMonth: [...months].sort((a,b)=>b.resultMinor-a.resultMinor)[0] ?? null,
    worstMonth: [...months].sort((a,b)=>a.resultMinor-b.resultMinor)[0] ?? null,
    expensesByCategory: [...expensesByCategoryMap.entries()].map(([name, value]) => ({ name, value })).sort((a,b)=>b.value-a.value),
  };
}

export async function getFinanceFixedItems() {
  const [transactions, payables, receivables] = await Promise.all([
    listFinanceTransactions(),
    listFinancePayables(),
    listFinanceReceivables(),
  ]);
  const recurringTransactions = transactions.filter((t) => t.recurrence !== "NONE" && !t.recurrenceSourceId);
  const recurringPayables = payables.filter((p) => p.recurrence !== "NONE");
  const recurringReceivables = receivables.filter((r) => r.recurrence !== "NONE");
  return { recurringTransactions, recurringPayables, recurringReceivables };
}

// Utilizados por actions de recurrence.
export { advanceDate, cardInstallmentDueDate };
