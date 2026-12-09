export default function FinanceInvestmentsPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Investimentos e patrimônio</h1>
        <p className="text-sm text-muted-foreground">O WorkHub acompanha patrimônio pela consolidação real de contas, transações, recebíveis e a pagar. Um módulo dedicado de investimentos (aportes/rentabilidade por ativo) não foi identificado como dado persistido acessível na referência pública do NoAzul.</p>
      </header>
      <section className="rounded-xl border bg-card p-5 space-y-3 text-sm">
        <p>Para acompanhar evolução patrimonial hoje, use:</p>
        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
          <li><a className="text-primary underline" href="/finance">Dashboard financeiro</a> — saldo consolidado e patrimônio líquido projetado.</li>
          <li><a className="text-primary underline" href="/finance/reports">Relatórios</a> — evolução diária do saldo/patrimônio.</li>
          <li><a className="text-primary underline" href="/finance/planning">Planejamento</a> — reservas, metas e objetivos financeiros.</li>
          <li><a className="text-primary underline" href="/finance/accounts">Contas</a> — saldos por conta/carteira.</li>
        </ul>
        <p className="text-muted-foreground">Nada é simulado: os valores vêm dos lançamentos reais.</p>
      </section>
    </div>
  );
}
