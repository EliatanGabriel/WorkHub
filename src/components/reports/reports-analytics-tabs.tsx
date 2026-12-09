import Link from "next/link";

const analyticsTabs = [
  { href: "/reports/analytics", label: "Visão geral" },
  { href: "/reports/projects", label: "Projetos" },
  { href: "/reports/demands", label: "Demandas" },
  { href: "/reports/qa", label: "QA" },
  { href: "/reports/productivity", label: "Produtividade" },
];

export function ReportsAnalyticsTabs() {
  return (
    <nav className="space-y-2" aria-label="Análises">
      <h3 className="text-sm font-semibold">Análises</h3>
      <div className="flex flex-wrap gap-1.5">
        {analyticsTabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className="rounded-md border px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            {tab.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
