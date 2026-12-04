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
  Lightbulb,
  Upload,
  UsersRound,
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
import { getDictionary } from "@/lib/i18n";

const NAV_GROUPS = [
  {
    key: "overview",
    items: [
      { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
      { key: "inbox", href: "/inbox", icon: Inbox },
      { key: "notifications", href: "/notifications", icon: Bell },
      { key: "users", href: "/users", icon: UsersRound },
    ],
  },
  {
    key: "management",
    items: [
      { key: "projects", href: "/projects", icon: FolderKanban },
      { key: "ideas", href: "/ideas", icon: Lightbulb },
      { key: "demands", href: "/demands", icon: ListTodo },
      { key: "qa", href: "/qa", icon: FlaskConical },
      { key: "releases", href: "/releases", icon: GitBranch },
      { key: "bugs", href: "/bugs", icon: Bug },
      { key: "workflows", href: "/workflows", icon: GitMerge },
      { key: "gantt", href: "/gantt", icon: GanttChartSquare },
    ],
  },
  {
    key: "personal",
    items: [
      { key: "tasks", href: "/tasks", icon: CheckSquare },
      { key: "calendar", href: "/calendar", icon: CalendarDays },
      { key: "time", href: "/time", icon: Timer },
      { key: "goals", href: "/goals", icon: Target },
      { key: "templates", href: "/templates", icon: LayoutTemplate },
      { key: "knowledge", href: "/knowledge", icon: BookOpen },
    ],
  },
  {
    key: "insights",
    items: [
      { key: "reports", href: "/reports", icon: BarChart3 },
      { key: "activity", href: "/activity", icon: Activity },
      { key: "assistant", href: "/assistant", icon: Sparkles },
      { key: "import", href: "/import", icon: Upload },
      { key: "settings", href: "/settings", icon: Settings },
    ],
  },
] as const;

export function AppSidebar({ locale }: { locale?: string }) {
  const pathname = usePathname();
  const t = getDictionary(locale);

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
                  <WorkHubMark className="size-9 rounded-xl shadow-sm" />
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
      <SidebarContent aria-label={t.groups.overview}>
        {NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.key}>
            <SidebarGroupLabel>{t.groups[group.key] ?? group.key}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const title = t.nav[item.key] ?? item.key;
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={active}
                        tooltip={title}
                        render={
                          <Link href={item.href} aria-current={active ? "page" : undefined}>
                            <item.icon aria-hidden="true" />
                            <span>{title}</span>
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
