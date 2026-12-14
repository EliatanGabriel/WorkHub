export type BreadcrumbCrumb = { label: string; href: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  work: "Trabalho",
  projects: "Projetos",
  planning: "Planejamento",
  bugs: "Bugs",
  qa: "QA",
  cases: "Casos de teste",
  plans: "Planos de teste",
  executions: "Execuções",
  releases: "Versões",
  workflows: "Workflows",
  gantt: "Cronograma",
  tasks: "Tarefas",
  calendar: "Calendário",
  time: "Registro de tempo",
  reports: "Relatórios",
  analytics: "Análises",
  productivity: "Produtividade",
  records: "Registros",
  assistant: "Assistente",
  settings: "Configurações",
  inbox: "Caixa de entrada",
  notifications: "Notificações",
  ideas: "Ideias",
  templates: "Modelos",
  import: "Importar",
  activity: "Atividades",
};

const ACTION_LABELS: Record<string, string> = {
  new: "Novo",
  edit: "Editar",
  execute: "Executar teste",
};

function segmentLabel(segment: string, isLast: boolean): string {
  if (UUID_RE.test(segment)) return "Detalhes";
  const known = SEGMENT_LABELS[segment] ?? ACTION_LABELS[segment];
  if (known) return known;
  // IDs dinâmicos (não-UUID) e demais segmentos não devem vazar como rótulo.
  if (!isLast) return segment.charAt(0).toUpperCase() + segment.slice(1);
  return "Detalhes";
}

/**
 * Monta a trilha de migalhas a partir do pathname, com nomes reais de
 * seções/ações e sem exibir identificadores (UUIDs viram "Detalhes").
 */
export function buildBreadcrumbs(pathname: string): BreadcrumbCrumb[] {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return [{ label: "Dashboard", href: "/dashboard" }];

  // Casos especiais conhecidos (rótulos melhores que o genérico).
  if (segments[0] === "qa" && segments[1] === "cases" && segments[3] === "execute") {
    return [
      { label: "QA", href: "/qa" },
      { label: "Casos de teste", href: "/qa/cases" },
      { label: "Executar teste", href: `/qa/cases/${segments[2]}/execute` },
    ];
  }
  if (segments[0] === "projects" && segments[1] === "planning") {
    const trail: BreadcrumbCrumb[] = [
      { label: "Projetos", href: "/projects" },
      { label: "Planejamento", href: "/projects/planning" },
    ];
    if (segments[2] === "new") trail.push({ label: "Novo projeto", href: "/projects/planning/new" });
    else if (segments[2]) trail.push({ label: "Detalhes do projeto", href: `/projects/planning/${segments[2]}` });
    return trail;
  }

  return segments.map((segment, index) => {
    const href = "/" + segments.slice(0, index + 1).join("/");
    const isLast = index === segments.length - 1;
    // Segmento dinâmico no meio (id) não é navegável com nome próprio: usa o href do pai.
    const label = segmentLabel(segment, isLast);
    return { label, href };
  });
}
