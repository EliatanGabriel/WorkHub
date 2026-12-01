"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FolderKanban,
  ListTodo,
  FlaskConical,
  CheckSquare,
  CalendarDays,
  BookOpen,
  BarChart3,
  Settings,
  Command,
  Inbox,
  Timer,
  Bell,
  GitBranch,
  Bug,
  GitMerge,
  GanttChartSquare,
  Target,
  LayoutTemplate,
  Activity,
  Sparkles,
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

const navGroups = [
  {
    label: "Visão geral",
    items: [
      { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { title: "Caixa de entrada", href: "/inbox", icon: Inbox },
      { title: "Notificações", href: "/notifications", icon: Bell },
    ],
  },
  {
    label: "Gestão",
    items: [
      { title: "Projetos", href: "/projects", icon: FolderKanban },
      { title: "Demandas", href: "/demands", icon: ListTodo },
      { title: "QA e testes", href: "/qa", icon: FlaskConical },
      { title: "Versões", href: "/releases", icon: GitBranch },
      { title: "Bugs", href: "/bugs", icon: Bug },
      { title: "Workflows", href: "/workflows", icon: GitMerge },
      { title: "Cronograma", href: "/gantt", icon: GanttChartSquare },
    ],
  },
  {
    label: "Organização pessoal",
    items: [
      { title: "Tarefas", href: "/tasks", icon: CheckSquare },
      { title: "Calendário", href: "/calendar", icon: CalendarDays },
      { title: "Registro de tempo", href: "/time", icon: Timer },
      { title: "Metas", href: "/goals", icon: Target },
      { title: "Modelos", href: "/templates", icon: LayoutTemplate },
      { title: "Base de conhecimento", href: "/knowledge", icon: BookOpen },
    ],
  },
  {
    label: "Insights e sistema",
    items: [
      { title: "Relatórios", href: "/reports", icon: BarChart3 },
      { title: "Atividades", href: "/activity", icon: Activity },
      { title: "Assistente", href: "/assistant", icon: Sparkles },
      { title: "Configurações", href: "/settings", icon: Settings },
    ],
  },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border/50 px-3 py-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className="rounded-xl hover:bg-sidebar-accent/80 transition-all duration-200"
              render={
                <Link href="/dashboard">
                  <div className="flex aspect-square size-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground shadow-sm">
                    <Command className="size-4" />
                  </div>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-bold text-base">WorkHub</span>
                    <span className="truncate text-xs text-muted-foreground/70">Personal Work Management</span>
                  </div>
                </Link>
              }
            />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {navGroups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={active}
                        tooltip={item.title}
                        render={
                          <Link href={item.href}>
                            <item.icon />
                            <span>{item.title}</span>
                          </Link>
                        }
                      />
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border px-4 py-3 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
        WorkHub v0.1.0
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
