export const SPACE_IDS = ["work"] as const;
export type SpaceId = (typeof SPACE_IDS)[number];
export type SpaceScope = SpaceId | "general";

export type SpaceConfig = {
  id: SpaceId;
  name: string;
  shortName: string;
  description: string;
  href: string;
  icon: "work";
  color: string;
  accent: string;
};

export const SPACES: Record<SpaceId, SpaceConfig> = {
  work: {
    id: "work", name: "Trabalho", shortName: "Trabalho", description: "Projetos, bugs, QA, workflows e produtividade profissional.", href: "/work", icon: "work", color: "#1a73e8", accent: "blue",
  },
};

export const SPACE_LIST = SPACE_IDS.map((id) => SPACES[id]);

export function isSpaceId(value: string | null | undefined): value is SpaceId { return Boolean(value && (SPACE_IDS as readonly string[]).includes(value)); }

const WORK_PREFIXES = [
  "/work", "/projects", "/tasks", "/bugs", "/qa", "/workflows", "/reports", "/activity", "/knowledge", "/calendar", "/inbox", "/time", "/templates", "/ideas", "/gantt", "/releases", "/assistant", "/import", "/settings", "/notifications",
];

export function getSpaceForPathname(pathname: string): SpaceScope {
  if (pathname === "/dashboard") return "general";
  if (WORK_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) return "work";
  return "work";
}

export function spaceHome(id: SpaceId): string { return SPACES[id].href; }
