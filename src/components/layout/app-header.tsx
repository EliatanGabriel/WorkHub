"use client";

import { usePathname } from "next/navigation";
import { Bell, Plus, Search } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const labels: Record<string, string> = {
  dashboard: "Dashboard",
  projects: "Projetos",
  demands: "Demandas",
  qa: "QA e testes",
  tasks: "Tarefas",
  calendar: "Calendário",
  knowledge: "Base de conhecimento",
  reports: "Relatórios",
  settings: "Configurações",
};

export function AppHeader() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  const current = segments[segments.length - 1] ?? "dashboard";
  const currentLabel = labels[current] ?? current;

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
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
        <div className="relative hidden lg:block">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input placeholder="Buscar..." className="w-56 pl-8" disabled />
        </div>
        <Button variant="outline" size="sm" disabled>
          <Plus className="size-4" />
          <span className="hidden sm:inline">Criar</span>
        </Button>
        <Button variant="ghost" size="icon" disabled aria-label="Notificações">
          <Bell className="size-4" />
        </Button>
        <Avatar size="sm">
          <AvatarFallback>WH</AvatarFallback>
        </Avatar>
      </div>
    </header>
  );
}
