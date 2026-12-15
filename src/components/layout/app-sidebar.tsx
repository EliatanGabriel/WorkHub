"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Briefcase,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ClipboardList,
  FlaskConical,
  Flag,
  FolderKanban,
  GanttChartSquare,
  GitBranch,
  GitMerge,
  Inbox,
  LayoutDashboard,
  LayoutTemplate,
  Lightbulb,
  Settings,
  Sparkles,
  Zap,
  StickyNote,
  Timer,
  Upload,
  Bug,
  Bell,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { WorkHubMark } from "@/components/brand/workhub-mark";
import { cn } from "@/lib/utils";
import { SPACE_LIST, SPACES, getSpaceForPathname, type SpaceId, type SpaceScope } from "@/lib/spaces";

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

type NavIcon = React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
type NavItem = { key: string; title: string; href: string; icon: NavIcon };
type NavGroup = { key: string; label: string; items: NavItem[] };

/* -------------------------------------------------------------------------- */
/* Navigation data                                                            */
/* -------------------------------------------------------------------------- */

const WORK_NAV: NavGroup[] = [
  {
    key: "overview",
    label: "Visão geral",
    items: [
      { key: "dashboard", title: "Dashboard profissional", href: "/work", icon: LayoutDashboard },
      { key: "priorities", title: "Central de prioridades", href: "/priorities", icon: Flag },
      { key: "inbox", title: "Caixa de entrada", href: "/inbox", icon: Inbox },
      { key: "notifications", title: "Notificações", href: "/notifications", icon: Bell },
    ],
  },
  {
    key: "management",
    label: "Gestão",
    items: [
      { key: "projects", title: "Projetos", href: "/projects", icon: FolderKanban },
      { key: "project-planning", title: "Planejamento de projetos", href: "/projects/planning", icon: ClipboardList },
      { key: "ideas", title: "Ideias", href: "/ideas", icon: Lightbulb },
      { key: "qa", title: "Bugs e QA", href: "/qa", icon: FlaskConical },
      { key: "bugs", title: "Gestão de Bugs", href: "/bugs", icon: Bug },
      { key: "releases", title: "Versões", href: "/releases", icon: GitBranch },
      { key: "workflows", title: "Workflows", href: "/workflows", icon: GitMerge },
      { key: "gantt", title: "Cronograma", href: "/gantt", icon: GanttChartSquare },
    ],
  },
  {
    key: "productivity",
    label: "Produtividade",
    items: [
      { key: "tasks", title: "Tarefas", href: "/tasks", icon: CheckSquare },
      { key: "calendar", title: "Calendário", href: "/calendar", icon: CalendarDays },
      { key: "time", title: "Registro de tempo", href: "/time", icon: Timer },
      { key: "templates", title: "Modelos", href: "/templates", icon: LayoutTemplate },
      { key: "notes", title: "Notas", href: "/notes", icon: StickyNote },
    ],
  },
  {
    key: "insights",
    label: "Insights",
    items: [
      { key: "reports", title: "Relatórios", href: "/reports", icon: BarChart3 },
      { key: "activity", title: "Atividades", href: "/work/activity", icon: Activity },
      { key: "assistant", title: "Assistente", href: "/assistant", icon: Sparkles },
      { key: "automations", title: "Automações", href: "/automations", icon: Zap },
      { key: "import", title: "Importar", href: "/import", icon: Upload },
      { key: "settings", title: "Configurações", href: "/settings", icon: Settings },
    ],
  },
];

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const SPACE_ICONS: Record<SpaceId, NavIcon> = {
  work: Briefcase,
};

function SpaceIcon({ space, className }: { space: SpaceScope; className?: string }) {
  const Icon = space === "general" ? LayoutDashboard : SPACE_ICONS[space];
  return <Icon className={className} aria-hidden={true} />;
}

function isRouteMatch(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Finds the single best matching href for the current route. Nested routes
 * (e.g. /work/activity) match their own item instead of also activating a
 * shorter parent entry (e.g. /work); the longest matching href wins.
 */
function findActiveHref(pathname: string, items: NavItem[]): string | null {
  let activeHref: string | null = null;
  for (const item of items) {
    if (!isRouteMatch(pathname, item.href)) continue;
    if (activeHref === null || item.href.length > activeHref.length) activeHref = item.href;
  }
  return activeHref;
}

const MENU_BUTTON_CLASSNAME = cn(
  "relative h-9 rounded-lg px-2.5",
  "text-sidebar-foreground/75 hover:text-sidebar-foreground",
  "hover:bg-sidebar-accent/60",
  "data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground data-active:font-medium",
  "focus-visible:ring-2",
  "transition-[width,height,padding,background-color,color] duration-200 ease-out",
);

function NavItemLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={active}
        tooltip={item.title}
        className={MENU_BUTTON_CLASSNAME}
        render={
          <Link href={item.href} aria-current={active ? "page" : undefined}>
            <span
              aria-hidden="true"
              className={cn(
                "absolute left-1 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-sidebar-primary transition-opacity duration-200",
                active ? "opacity-100" : "opacity-0",
                "group-data-[collapsible=icon]:hidden",
              )}
            />
            <Icon
              aria-hidden={true}
              className={cn(
                "shrink-0 transition-colors duration-200",
                active
                  ? "text-sidebar-primary"
                  : "text-sidebar-foreground/50 group-hover/menu-button:text-sidebar-foreground/80",
              )}
            />
            <span className="flex-1 truncate group-data-[collapsible=icon]:hidden">{item.title}</span>
          </Link>
        }
      />
    </SidebarMenuItem>
  );
}

/* -------------------------------------------------------------------------- */
/* Space switcher                                                             */
/* -------------------------------------------------------------------------- */

export function SpaceSwitcher({ current }: { current: SpaceScope }) {
  const currentSpace = current === "general" ? null : SPACES[current];
  const currentName = currentSpace?.name ?? "Dashboard geral";
  const eyebrow = currentSpace ? "Espaço atual" : "Contexto atual";

  return (
    <details className="group relative w-full">
      <summary
        className={cn(
          "flex min-h-11 w-full cursor-pointer list-none items-center gap-2.5 rounded-xl border border-sidebar-border/70",
          "bg-sidebar-accent/30 px-2.5 py-2 shadow-sm",
          "transition-[background-color,border-color,box-shadow] duration-200 ease-out",
          "hover:border-sidebar-primary/40 hover:bg-sidebar-accent/50",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
          "[&::-webkit-details-marker]:hidden",
        )}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary/10 text-sidebar-primary">
          <SpaceIcon space={current} className="size-4" />
        </span>
        <span className="grid min-w-0 flex-1 text-left leading-tight">
          <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{eyebrow}</span>
          <span className="truncate text-[13px] font-semibold text-sidebar-foreground">{currentName}</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
        />
      </summary>
      <div
        className={cn(
          "absolute left-0 right-0 top-full z-50 mt-2 rounded-xl border border-sidebar-border/70",
          "bg-popover p-1.5 shadow-xl shadow-black/20",
        )}
      >
        {current !== "general" && (
          <div className="mb-1 border-b border-sidebar-border/60 pb-1">
            <Link
              href="/dashboard"
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors duration-150",
                "text-popover-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
              )}
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-sidebar-primary/10 text-sidebar-primary">
                <SpaceIcon space="general" className="size-3.5" />
              </span>
              <span className="flex-1 truncate font-medium">Dashboard geral</span>
            </Link>
          </div>
        )}
        <p className="px-2 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Trocar de espaço
        </p>
        <ul className="space-y-0.5">
          {SPACE_LIST.map((space) => {
            const isCurrent = current === space.id;
            return (
              <li key={space.id}>
                <Link
                  href={space.href}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors duration-150",
                    "text-popover-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                    isCurrent && "bg-sidebar-accent/50 text-sidebar-accent-foreground",
                  )}
                >
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-sidebar-primary/10 text-sidebar-primary">
                    <SpaceIcon space={space.id} className="size-3.5" />
                  </span>
                  <span className="flex-1 truncate font-medium">{space.name}</span>
                  {isCurrent && (
                    <span className="rounded-full bg-sidebar-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-sidebar-accent-foreground">
                      Atual
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </details>
  );
}

/* -------------------------------------------------------------------------- */
/* Sidebar                                                                    */
/* -------------------------------------------------------------------------- */

const GENERAL_MENU: NavItem[] = [
  { key: "dashboard", title: "Dashboard geral", href: "/dashboard", icon: LayoutDashboard },
  ...SPACE_LIST.map((space): NavItem => ({
    key: space.id,
    title: space.name,
    href: space.href,
    icon: SPACE_ICONS[space.id],
  })),
];

export function AppSidebar({ locale }: { locale?: string }) {
  void locale;
  const pathname = usePathname();
  const scope = getSpaceForPathname(pathname);

  const spaceNav = WORK_NAV;

  const isGeneral = scope === "general";

  // Active state: at most one entry per rendered menu can be active, and the
  // longest matching href wins so nested routes don't light up parent items.
  const renderedItems = isGeneral ? GENERAL_MENU : spaceNav.flatMap((group) => group.items);
  const activeHref = findActiveHref(pathname, renderedItems);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="gap-3 border-b border-sidebar-border/50 px-3 py-4 group-data-[collapsible=icon]:px-2">
        {/* A. Cabeçalho da plataforma */}
        <div className="flex items-center gap-2.5 px-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <WorkHubMark className="size-9 shrink-0 rounded-xl shadow-sm group-data-[collapsible=icon]:size-8" />
          <div className="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
            <span className="truncate text-[15px] font-bold tracking-tight text-sidebar-foreground">WorkHub</span>
            <span className="truncate text-[11px] text-muted-foreground">Plataforma de trabalho</span>
          </div>
        </div>

        {/* B. Seletor de espaço */}
        <div className="group-data-[collapsible=icon]:hidden">
          <SpaceSwitcher current={scope} />
        </div>
      </SidebarHeader>

      {/* C. Menu principal */}
      <SidebarContent aria-label="Menu principal" className="gap-1 px-1 py-2">
        {isGeneral ? (
          <SidebarGroup className="p-2">
            <SidebarGroupLabel className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
              Menu principal
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {GENERAL_MENU.map((item) => (
                  <NavItemLink key={item.key} item={item} active={activeHref === item.href} />
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : (
          spaceNav.map((group) => (
            <SidebarGroup key={group.key} className="p-2">
              <SidebarGroupLabel className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                {group.label}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-0.5">
                  {group.items.map((item) => (
                    <NavItemLink key={item.href} item={item} active={activeHref === item.href} />
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))
        )}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border/60 px-4 py-3 text-[11px] text-muted-foreground group-data-[collapsible=icon]:hidden">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate">WorkHub v0.1.0</span>
          <span className="truncate text-muted-foreground">Trabalho</span>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
