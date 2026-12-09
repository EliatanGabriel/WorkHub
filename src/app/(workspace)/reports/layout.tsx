export default function ReportsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Relatórios</h1>
        <p className="text-sm text-muted-foreground">
          Centralize suas pesquisas, reuniões, visitas técnicas e atividades.
        </p>
      </div>
      {children}
    </div>
  );
}
