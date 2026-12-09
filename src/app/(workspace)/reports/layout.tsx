import Link from "next/link";
const tabs = [
  { href: "/reports", label: "Visão geral" },
  { href: "/reports/records", label: "Registros" },
  { href: "/reports/projects", label: "Projetos" },
  { href: "/reports/demands", label: "Demandas" },
  { href: "/reports/qa", label: "QA" },
  { href: "/reports/productivity", label: "Produtividade" },
];

export default function ReportsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-semibold tracking-tight">Relatórios</h1><p className="text-sm text-muted-foreground">Indicadores e análises com dados reais.</p></div>
      <div className="flex flex-wrap gap-2">{tabs.map((t) => <Link key={t.href} href={t.href} className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent">{t.label}</Link>)}</div>
      {children}
    </div>
  );
}
