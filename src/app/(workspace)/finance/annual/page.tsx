import { getFinanceAnnualSummary } from "@/modules/finance/service";
import { formatMinor } from "@/modules/finance/money";
import { todayKey } from "@/modules/personal/service";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default async function FinanceAnnualPage({ searchParams }: { searchParams?: Promise<{ year?: string }> }) {
  const sp = (await searchParams) ?? {};
  const year = Number(sp.year || todayKey().slice(0, 4));
  const data = await getFinanceAnnualSummary(year);
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Resumo anual</h1>
          <p className="text-sm text-muted-foreground">Consolidação real por mês: receitas, despesas e resultado do ano.</p>
        </div>
        <form className="flex items-end gap-2">
          <label className="space-y-1 text-sm"><span>Ano</span><Input name="year" type="number" min={2000} max={2100} defaultValue={String(data.year)} className="w-32" /></label>
          <Button type="submit" variant="outline">Ver ano</Button>
        </form>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Receitas no ano</p><p className="mt-2 text-2xl font-semibold text-emerald-600">{formatMinor(data.incomeMinor)}</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Despesas no ano</p><p className="mt-2 text-2xl font-semibold text-red-600">{formatMinor(data.expensesMinor)}</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Resultado</p><p className={`mt-2 text-2xl font-semibold ${data.resultMinor >= 0 ? "text-emerald-600" : "text-red-600"}`}>{formatMinor(data.resultMinor)}</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Média mensal de despesas</p><p className="mt-2 text-2xl font-semibold">{formatMinor(data.averageMonthlyExpenseMinor)}</p></div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-xl border bg-card p-4 lg:col-span-2">
          <h2 className="font-semibold">Meses</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted"><tr><th className="p-2 text-left">Mês</th><th className="p-2 text-right">Receitas</th><th className="p-2 text-right">Despesas</th><th className="p-2 text-right">Resultado</th></tr></thead>
              <tbody>
                {data.months.map((m) => (
                  <tr key={m.month} className="border-t">
                    <td className="p-2 capitalize">{m.label} {String(data.year).slice(2)}</td>
                    <td className="p-2 text-right text-emerald-600">{formatMinor(m.incomeMinor)}</td>
                    <td className="p-2 text-right text-red-600">{formatMinor(m.expensesMinor)}</td>
                    <td className={`p-2 text-right font-medium ${m.resultMinor >= 0 ? "text-emerald-600" : "text-red-600"}`}>{formatMinor(m.resultMinor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="rounded-xl border bg-card p-4">
          <h2 className="font-semibold">Destaques</h2>
          <div className="mt-3 space-y-3 text-sm">
            <p>Melhor mês: <strong>{data.bestMonth?.label ?? "—"}</strong> <span className="text-muted-foreground">({formatMinor(data.bestMonth?.resultMinor ?? 0)})</span></p>
            <p>Pior mês: <strong>{data.worstMonth?.label ?? "—"}</strong> <span className="text-muted-foreground">({formatMinor(data.worstMonth?.resultMinor ?? 0)})</span></p>
            <p>Média de receita: <strong>{formatMinor(data.averageMonthlyIncomeMinor)}</strong></p>
            <div className="border-t pt-3">
              <p className="mb-2 font-medium">Despesas por categoria (ano)</p>
              {data.expensesByCategory.slice(0, 8).map((c) => <p key={c.name} className="flex justify-between border-b py-1 last:border-0"><span>{c.name}</span><span>{formatMinor(c.value)}</span></p>)}
              {!data.expensesByCategory.length && <p className="text-muted-foreground">Sem despesas no período.</p>}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
