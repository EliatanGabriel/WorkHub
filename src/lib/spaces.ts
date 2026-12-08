export const SPACE_IDS = ["work", "personal", "growth", "finance"] as const;
export type SpaceId = (typeof SPACE_IDS)[number];
export type SpaceScope = SpaceId | "general";

export type SpaceConfig = {
  id: SpaceId;
  name: string;
  shortName: string;
  description: string;
  href: string;
  icon: "work" | "personal" | "growth" | "finance";
  color: string;
  accent: string;
};

export const SPACES: Record<SpaceId, SpaceConfig> = {
  work: {
    id: "work", name: "Trabalho", shortName: "Trabalho", description: "Projetos, demandas, QA, workflows e produtividade profissional.", href: "/work", icon: "work", color: "#1a73e8", accent: "blue",
  },
  personal: {
    id: "personal", name: "Organização pessoal", shortName: "Pessoal", description: "Rotina, tarefas, calendário, hábitos e anotações da vida cotidiana.", href: "/personal", icon: "personal", color: "#33b679", accent: "green",
  },
  growth: {
    id: "growth", name: "Desenvolvimento pessoal", shortName: "Desenvolvimento", description: "Metas, estudos, leituras, competências e diário.", href: "/growth", icon: "growth", color: "#8e24aa", accent: "purple",
  },
  finance: {
    id: "finance", name: "Finanças", shortName: "Finanças", description: "Contas, transações, orçamentos, cartões, recebimentos e pagamentos.", href: "/finance", icon: "finance", color: "#f4511e", accent: "orange",
  },
};

export const SPACE_LIST = SPACE_IDS.map((id) => SPACES[id]);

export function isSpaceId(value: string | null | undefined): value is SpaceId { return Boolean(value && (SPACE_IDS as readonly string[]).includes(value)); }

const WORK_PREFIXES = [
  "/work", "/projects", "/tasks", "/demands", "/bugs", "/qa", "/workflows", "/reports", "/activity", "/knowledge", "/calendar", "/inbox", "/time", "/templates", "/ideas", "/gantt", "/releases", "/assistant", "/import", "/settings", "/notifications",
];

export function getSpaceForPathname(pathname: string): SpaceScope {
  if (pathname === "/dashboard") return "general";
  if (pathname.startsWith("/personal")) return "personal";
  if (pathname.startsWith("/growth")) return "growth";
  if (pathname.startsWith("/finance")) return "finance";
  if (WORK_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) return "work";
  return "work";
}

export function spaceHome(id: SpaceId): string { return SPACES[id].href; }
