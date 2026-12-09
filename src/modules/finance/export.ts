import { formatMinor } from "./money";
import type { FinanceTransactionView } from "./service";

function csvCell(value: string | number | null | undefined): string {
  const text = String(value ?? "");
  return /[",\n\r;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const typeLabels: Record<string, string> = { INCOME: "Receita", EXPENSE: "Despesa", TRANSFER: "Transferência" };
const statusLabels: Record<string, string> = { PENDING: "Pendente", CLEARED: "Efetivada", RECONCILED: "Reconciliada", CANCELED: "Cancelada" };

export function renderFinanceReportCsv(transactions: FinanceTransactionView[]): string {
  const headers = ["id", "data", "tipo", "status", "descricao", "valor_brl", "valor_minor", "categoria", "subcategoria", "conta", "conta_destino", "forma_pagamento", "recorrencia", "recorrencia_de", "recorrencia_chave", "estorno_de", "observacoes"];
  const rows = transactions.map((transaction) => [
    transaction.id,
    transaction.occurredOn,
    typeLabels[transaction.type] ?? transaction.type,
    statusLabels[transaction.status] ?? transaction.status,
    transaction.description,
    formatMinor(transaction.amountMinor).replace(/\u00a0/g, " "),
    transaction.amountMinor,
    transaction.categoryName,
    transaction.subcategoryName,
    transaction.accountName,
    transaction.toAccountName,
    transaction.paymentMethod,
    transaction.recurrence,
    transaction.recurrenceSourceId,
    transaction.recurrenceKey,
    transaction.reversalOfId,
    transaction.notes,
  ]);
  return `\uFEFF${[headers, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n")}\r\n`;
}
