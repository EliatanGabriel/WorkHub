"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpen,
  Briefcase,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ClipboardList,
  Clock3,
  FlaskConical,
  FolderKanban,
  GanttChartSquare,
  GitBranch,
  GitMerge,
  GraduationCap,
  Home,
  Inbox,
  LayoutDashboard,
  LayoutTemplate,
  Lightbulb,
  ListTodo,
  PiggyBank,
  Receipt,
  Settings,
  Sparkles,
  StickyNote,
  Target,
  Timer,
  TrendingUp,
  Upload,
  UserRound,
  Wallet,
  Bug,
  Bell,
} from "lucide-react";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarRail } from "@/components/ui/sidebar";
import { WorkHubMark } from "@/components/brand/workhub-mark";
import { getDictionary } from "@/lib/i18n";
import { SPACE_LIST, SPACES, getSpaceForPathname, type SpaceId, type SpaceScope } from "@/lib/spaces";

type NavItem = { key: string; title: string; href: string; icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }> };
type NavGroup = { key: string; label: string; items: NavItem[] };

const WORK_NAV: NavGroup[] = [
  { key: "overview", label: "Visão geral", items: [{ key: "dashboard", title: "Dashboard profissional", href: "/work", icon: LayoutDashboard }, { key: "inbox", title: "Caixa de entrada", href: "/inbox", icon: Inbox }, { key: "notifications", title: "Notificações", href: "/notifications", icon: Bell }] },
  { key: "management", label: "Gestão", items: [{ key: "projects", title: "Projetos", href: "/projects", icon: FolderKanban }, { key: "ideas", title: "Ideias", href: "/ideas", icon: Lightbulb }, { key: "demands", title: "Demandas", href: "/demands", icon: ListTodo }, { key: "qa", title: "Bugs e QA", href: "/qa", icon: FlaskConical }, { key: "bugs", title: "Bugs", href: "/bugs", icon: Bug }, { key: "releases", title: "Versões", href: "/releases", icon: GitBranch }, { key: "workflows", title: "Workflows", href: "/workflows", icon: GitMerge }, { key: "gantt", title: "Cronograma", href: "/gantt", icon: GanttChartSquare }] },
  { key: "personal", label: "Produtividade", items: [{ key: "tasks", title: "Tarefas", href: "/tasks", icon: CheckSquare }, { key: "calendar", title: "Calendário", href: "/calendar", icon: CalendarDays }, { key: "time", title: "Registro de tempo", href: "/time", icon: Timer }, { key: "notes", title: "Notas de trabalho", href: "/work/notes", icon: StickyNote }, { key: "templates", title: "Modelos", href: "/templates", icon: LayoutTemplate }] },
  { key: "insights", label: "Insights", items: [{ key: "reports", title: "Relatórios", href: "/reports", icon: BarChart3 }, { key: "activity", title: "Atividades", href: "/work/activity", icon: Activity }, { key: "assistant", title: "Assistente", href: "/assistant", icon: Sparkles }, { key: "import", title: "Importar", href: "/import", icon: Upload }, { key: "settings", title: "Configurações", href: "/work/settings", icon: Settings }] },
];

const PERSONAL_NAV: NavGroup[] = [
  { key: "overview", label: "Organização", items: [{ key: "dashboard", title: "Dashboard pessoal", href: "/personal", icon: Home }, { key: "today", title: "Meu dia", href: "/personal/day", icon: ClipboardList }] },
  { key: "planning", label: "Planejamento", items: [{ key: "tasks", title: "Tarefas pessoais", href: "/personal/tasks", icon: CheckSquare }, { key: "calendar", title: "Calendário", href: "/personal/calendar", icon: CalendarDays }, { key: "habits", title: "Hábitos", href: "/personal/habits", icon: Sparkles }, { key: "routines", title: "Rotinas", href: "/personal/routines", icon: Timer }] },
  { key: "personal", label: "Conteúdo", items: [{ key: "notes", title: "Notas pessoais", href: "/personal/notes", icon: BookOpen }, { key: "links", title: "Links salvos", href: "/personal/links", icon: BookOpen }] },
  { key: "system", label: "Sistema", items: [{ key: "settings", title: "Configurações", href: "/personal/settings", icon: Settings }] },
];

const GROWTH_NAV: NavGroup[] = [
  { key: "overview", label: "Desenvolvimento", items: [{ key: "dashboard", title: "Dashboard", href: "/growth", icon: LayoutDashboard }] },
  { key: "growth", label: "Objetivos", items: [{ key: "goals", title: "Metas e objetivos", href: "/growth/goals", icon: Target }, { key: "projects", title: "Projetos pessoais", href: "/growth/projects", icon: FolderKanban }] },
  { key: "study", label: "Estudos", items: [{ key: "studies", title: "Estudos", href: "/growth/studies", icon: GraduationCap }, { key: "focus", title: "Modo Foco", href: "/growth/focus", icon: Timer }, { key: "readings", title: "Leituras", href: "/growth/readings", icon: BookOpen }] },
  { key: "personal", label: "Evolução", items: [{ key: "reviews", title: "Revisão semanal", href: "/growth/reviews", icon: BookOpen }, { key: "skills", title: "Competências", href: "/growth/skills", icon: Sparkles }, { key: "journal", title: "Diário pessoal", href: "/growth/journal", icon: StickyNote }] },
  { key: "system", label: "Sistema", items: [{ key: "settings", title: "Configurações", href: "/growth/settings", icon: Settings }] },
];

const FINANCE_NAV: NavGroup[] = [
  { key: "overview", label: "Finanças", items: [{ key: "dashboard", title: "Dashboard financeiro", href: "/finance", icon: Wallet }, { key: "annual", title: "Resumo anual", href: "/finance/annual", icon: CalendarDays }] },
  { key: "money", label: "Movimentações", items: [{ key: "transactions", title: "Transações", href: "/finance/transactions", icon: Receipt }, { key: "accounts", title: "Contas e carteiras", href: "/finance/accounts", icon: Briefcase }, { key: "cards", title: "Cartões", href: "/finance/cards", icon: CreditCardIcon }, { key: "fixed", title: "Contas fixas/recorrentes", href: "/finance/fixed", icon: Clock3 }] },
  { key: "planning", label: "Planejamento", items: [{ key: "budgets", title: "Orçamentos e limites", href: "/finance/budgets", icon: BarChart3 }, { key: "payables", title: "Contas a pagar", href: "/finance/payables", icon: ClipboardList }, { key: "receivables", title: "Contas a receber", href: "/finance/receivables", icon: CheckSquare }, { key: "planning", title: "Metas e planejamento", href: "/finance/planning", icon: PiggyBank }, { key: "investments", title: "Investimentos", href: "/finance/investments", icon: TrendingUp }] },
  { key: "reports", label: "Análises", items: [{ key: "reports", title: "Relatórios", href: "/finance/reports", icon: BarChart3 }] },
  { key: "system", label: "Sistema", items: [{ key: "settings", title: "Configurações", href: "/finance/settings", icon: Settings }] },
];

function CreditCardIcon({ className }: { className?: string }) { return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg>; }
function spaceIcon(space: SpaceId | SpaceScope, className = "size-4") { const iconClass = className; if (space === "personal") return <UserRound className={iconClass} />; if (space === "growth") return <GraduationCap className={iconClass} />; if (space === "finance") return <Wallet className={iconClass} />; if (space === "work") return <Briefcase className={iconClass} />; return <LayoutDashboard className={iconClass} />; }

export function SpaceSwitcher({ current }: { current: SpaceScope }) { const currentSpace = current === "general" ? null : SPACES[current]; return <details className="group relative w-full"><summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl border border-sidebar-border/60 px-2 py-2 hover:bg-sidebar-accent [&::-webkit-details-marker]:hidden"><span className="flex size-8 items-center justify-center rounded-lg" style={{ backgroundColor: `${currentSpace?.color ?? "#1a73e8"}22`, color: currentSpace?.color ?? "#1a73e8" }}>{spaceIcon(current)}</span><span className="grid flex-1 text-left leading-tight"><span className="text-[10px] uppercase tracking-wide text-muted-foreground">WorkHub</span><span className="truncate text-sm font-semibold">{currentSpace?.name ?? "Dashboard geral"}</span></span><ChevronDown className="size-4 text-muted-foreground transition group-open:rotate-180" /></summary><div className="absolute left-0 right-0 top-full z-50 mt-2 space-y-1 rounded-xl border bg-popover p-1 shadow-xl"><p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">WorkHub</p><Link href="/dashboard" className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-muted"><LayoutDashboard className="size-4" /><span className="flex-1">Dashboard geral</span></Link><p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Espaços</p>{SPACE_LIST.map((space) => <Link key={space.id} href={space.href} className={`flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-muted ${current === space.id ? "bg-muted" : ""}`}><span className="flex size-6 items-center justify-center rounded-md" style={{ backgroundColor: `${space.color}22`, color: space.color }}>{spaceIcon(space.id, "size-3.5")}</span><span className="flex-1">{space.name}</span>{current === space.id && <span className="text-xs text-muted-foreground">Atual</span>}</Link>)}</div></details>; }

export function AppSidebar({ locale }: { locale?: string }) {
  const pathname = usePathname(); const t = getDictionary(locale); void t; const scope = getSpaceForPathname(pathname); const spaceId: SpaceId = scope === "general" ? "work" : scope; const nav = spaceId === "personal" ? PERSONAL_NAV : spaceId === "growth" ? GROWTH_NAV : spaceId === "finance" ? FINANCE_NAV : WORK_NAV; const config = scope === "general" ? { name: "WorkHub", color: "#1a73e8", href: "/dashboard" } : SPACES[spaceId]; const homeHref = scope === "general" ? "/dashboard" : config.href;
  return <Sidebar collapsible="icon"><SidebarHeader className="border-b border-sidebar-border/50 px-3 py-4 space-y-3"><SidebarMenu><SidebarMenuItem><SidebarMenuButton size="lg" className="rounded-xl" render={<Link href={homeHref}><WorkHubMark className="size-9 rounded-xl shadow-sm" /><div className="grid flex-1 text-left text-sm leading-tight"><span className="truncate font-bold text-base">WorkHub</span><span className="truncate text-xs text-muted-foreground/70">{scope === "general" ? "Plataforma multi-espaços" : config.name}</span></div></Link>} /></SidebarMenuItem></SidebarMenu><div className="group-data-[collapsible=icon]:hidden"><SpaceSwitcher current={scope} /></div></SidebarHeader><SidebarContent aria-label={scope === "general" ? "Dashboard geral" : config.name}>{scope === "general" ? <SidebarGroup><SidebarGroupLabel>WorkHub</SidebarGroupLabel><SidebarGroupContent><SidebarMenu><SidebarMenuItem><SidebarMenuButton isActive render={<Link href="/dashboard"><LayoutDashboard /><span>Dashboard geral</span></Link>} /></SidebarMenuItem>{SPACE_LIST.map((space) => <SidebarMenuItem key={space.id}><SidebarMenuButton render={<Link href={space.href}><span>{spaceIcon(space.id)}</span><span>{space.name}</span></Link>} /></SidebarMenuItem>)}</SidebarMenu></SidebarGroupContent></SidebarGroup> : nav.map((group) => <SidebarGroup key={group.key}><SidebarGroupLabel>{group.label}</SidebarGroupLabel><SidebarGroupContent><SidebarMenu>{group.items.map((item) => { const active = pathname === item.href || pathname.startsWith(`${item.href}/`); const Icon = item.icon; return <SidebarMenuItem key={item.href}><SidebarMenuButton isActive={active} tooltip={item.title} render={<Link href={item.href} aria-current={active ? "page" : undefined}><Icon aria-hidden={true} /><span>{item.title}</span></Link>} /></SidebarMenuItem>; })}</SidebarMenu></SidebarGroupContent></SidebarGroup>)}</SidebarContent><SidebarFooter className="border-t border-sidebar-border px-4 py-3 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">WorkHub v0.1.0 · Multi-espaços</SidebarFooter><SidebarRail /></Sidebar>; }
