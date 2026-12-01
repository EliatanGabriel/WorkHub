"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Plus } from "lucide-react";
import { GlobalSearch } from "@/components/search/global-search";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const labels: Record<string, string> = {
  dashboard: "Dashboard",
  projects: "Projetos",
  demands: "Demandas",
  qa: "QA e testes",
  tasks: "Tarefas",
  calendar: "Calendário",
  knowledge: "Base de conhecimento",
  inbox: "Caixa de entrada",
  time: "Registro de tempo",
  notifications: "Notificações",
  releases: "Versões",
  bugs: "Bugs",
  workflows: "Workflows",
  gantt: "Cronograma",
  goals: "Metas",
  templates: "Modelos",
  activity: "Atividades",
  assistant: "Assistente",
  reports: "Relatórios",
  settings: "Configurações",
};

function initialsFor(name?: string) {
  const normalized = (name ?? "").trim() || "WorkHub";
  const parts = normalized.split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? `${parts[0][0]}${parts[1][0]}` : normalized.slice(0, 2)).toUpperCase();
}

export function AppHeader({ profileName, unreadNotifications = 0 }: { profileName?: string; unreadNotifications?: number }) {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  const current = segments[segments.length - 1] ?? "dashboard";
  const currentLabel = labels[current] ?? current;

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border/40 bg-background/80 backdrop-blur-md px-4 sticky top-0 z-10">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-2 h-4" />
      <Breadcrumb className="hidden sm:block">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/dashboard">WorkHub</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{currentLabel}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <div className="ml-auto flex items-center gap-2">
        <GlobalSearch />
        <kbd className="hidden md:inline-flex items-center gap-1 rounded-md border border-border/50 bg-muted/50 px-2 py-1 text-[10px] font-medium text-muted-foreground">
          <span className="text-xs">⌘</span>K
        </kbd>
        <Button variant="outline" size="sm" render={<Link href="/inbox" />} aria-label="Criar item na caixa de entrada">
          <Plus className="size-4" />
          <span className="hidden sm:inline">Criar</span>
        </Button>
        <Button variant="ghost" size="icon" className="relative" render={<Link href="/notifications" />} aria-label={`Notificações${unreadNotifications ? `, ${unreadNotifications} não lidas` : ""}`} data-testid="notifications-trigger">
          <Bell className="size-4" />
          {unreadNotifications > 0 && <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-destructive text-[9px] font-bold text-destructive-foreground">{unreadNotifications > 9 ? "9+" : unreadNotifications}</span>}
        </Button>
        <Avatar size="sm">
          <AvatarFallback>{initialsFor(profileName)}</AvatarFallback>
        </Avatar>
      </div>
    </header>
  );
}
