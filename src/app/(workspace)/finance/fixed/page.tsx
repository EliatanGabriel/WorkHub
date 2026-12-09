import { getFinanceFixedItems } from "@/modules/finance/service";
import { formatMinor } from "@/modules/finance/money";
import Link from "next/link";

const recurrence: Record<string, string> = { NONE: "Sem recorrência", DAILY: "Diária", WEEKLY: "Semanal", MONTHLY: "Mensal", YEARLY: "Anual" };

export default async function FinanceFixedPage() {
  const data = await getFinanceFixedItems();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Contas fixas e recorrências</h1>
        <p className="text-sm text-muted-foreground">Visão consolidada das recorrências reais cadastradas (transações, contas a pagar e a receber). Para criar/editar, use o módulo de origem.</p>
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-xl border bg-card p-4">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Transações recorrentes</h2><Link href="/finance/transactions" className="text-xs text-primary hover:underline">Abrir transações</Link></div>
          <div className="space-y-2">
            {data.recurringTransactions.map((t) => (
              <div key={t.id} className="border-b pb-2 text-sm last:border-0">
                <p className="font-medium">{t.description}</p>
                <p className="text-xs text-muted-foreground">{recurrence[t.recurrence] ?? t.recurrence} · {t.occurredOn} · {t.type === "INCOME" ? "Receita" : t.type === "EXPENSE" ? "Despesa" : "Transferência"}</p>
                <p className={t.type === "INCOME" ? "text-emerald-600" : t.type === "EXPENSE" ? "text-red-600" : ""}>{formatMinor(t.amountMinor)}</p>
              </div>
            ))}
            {!data.recurringTransactions.length && <p className="text-sm text-muted-foreground">Nenhuma transação recorrente.</p>}
          </div>
        </section>

        <section className="rounded-xl border bg-card p-4">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Contas a pagar fixas</h2><Link href="/finance/payables" className="text-xs text-primary hover:underline">Abrir a pagar</Link></div>
          <div className="space-y-2">
            {data.recurringPayables.map((p) => (
              <div key={p.id} className="border-b pb-2 text-sm last:border-0">
                <p className="font-medium">{p.title}</p>
                <p className="text-xs text-muted-foreground">{recurrence[p.recurrence] ?? p.recurrence} · vence {p.dueDate} · {p.status}</p>
                <p className="text-red-600">{formatMinor(p.amountMinor)}</p>
              </div>
            ))}
            {!data.recurringPayables.length && <p className="text-sm text-muted-foreground">Nenhuma conta a pagar recorrente.</p>}
          </div>
        </section>

        <section className="rounded-xl border bg-card p-4">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Contas a receber fixas</h2><Link href="/finance/receivables" className="text-xs text-primary hover:underline">Abrir a receber</Link></div>
          <div className="space-y-2">
            {data.recurringReceivables.map((r) => (
              <div key={r.id} className="border-b pb-2 text-sm last:border-0">
                <p className="font-medium">{r.title}</p>
                <p className="text-xs text-muted-foreground">{recurrence[r.recurrence] ?? r.recurrence} · prevista {r.expectedDate} · {r.status}</p>
                <p className="text-emerald-600">{formatMinor(r.amountMinor)}</p>
              </div>
            ))}
            {!data.recurringReceivables.length && <p className="text-sm text-muted-foreground">Nenhuma conta a receber recorrente.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
