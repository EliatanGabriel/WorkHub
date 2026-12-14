"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Archive,
  CheckCircle2,
  FolderKanban,
  Lightbulb,
  Plus,
  Search,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar, StatusPill } from "./planning-ui";
import type { PlanningProjectItem, PlanningStatus } from "./types";

const STATUS_LABELS: Record<PlanningStatus, string> = {
  not_started: "Em planejamento",
  active: "Em desenvolvimento",
  paused: "Pausado",
  completed: "Concluído",
  archived: "Arquivado",
};

const STATUS_TONES: Record<PlanningStatus, "info" | "warning" | "success" | "secondary"> = {
  not_started: "info",
  active: "info",
  paused: "warning",
  completed: "success",
  archived: "secondary",
};

type View = "all" | "planning" | "development" | "completed" | "archived";

export function PlanningProjectsClient({ projects }: { projects: PlanningProjectItem[] }) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("all");

  const stats = useMemo(
    () => ({
      total: projects.length,
      planning: projects.filter((p) => p.status === "not_started" || p.status === "paused").length,
      development: projects.filter((p) => p.status === "active").length,
      completed: projects.filter((p) => p.status === "completed").length,
      archived: projects.filter((p) => p.status === "archived").length,
    }),
    [projects],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((project) => {
      if (view === "planning" && !["not_started", "paused"].includes(project.status)) return false;
      if (view === "development" && project.status !== "active") return false;
      if (view === "completed" && project.status !== "completed") return false;
      if (view === "archived" && project.status !== "archived") return false;
      if (view === "all" && project.status === "archived") return false;
      if (!q) return true;
      return `${project.name} ${project.description ?? ""} ${project.category ?? ""}`.toLowerCase().includes(q);
    });
  }, [projects, query, view]);

  const views: Array<{ id: View; label: string; count: number }> = [
    { id: "all", label: "Todos", count: stats.total - stats.archived },
    { id: "planning", label: "Em planejamento", count: stats.planning },
    { id: "development", label: "Em desenvolvimento", count: stats.development },
    { id: "completed", label: "Concluídos", count: stats.completed },
    { id: "archived", label: "Arquivados", count: stats.archived },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Projetos cadastrados" value={stats.total} icon={FolderKanban} />
        <StatCard label="Em planejamento" value={stats.planning} icon={Lightbulb} tone="text-blue-600 dark:text-blue-400" />
        <StatCard label="Em desenvolvimento" value={stats.development} icon={Wrench} tone="text-violet-600 dark:text-violet-400" />
        <StatCard label="Concluídos" value={stats.completed} icon={CheckCircle2} tone="text-emerald-600 dark:text-emerald-400" />
        <StatCard label="Arquivados" value={stats.archived} icon={Archive} tone="text-zinc-500" />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {views.map((item) => (
            <Button key={item.id} size="sm" variant={view === item.id ? "default" : "outline"} onClick={() => setView(item.id)} className="h-8">
              {item.label}
              <span className={`ml-1.5 rounded-full px-1.5 text-[10px] ${view === item.id ? "bg-primary-foreground/20" : "bg-muted text-muted-foreground"}`}>
                {item.count}
              </span>
            </Button>
          ))}
        </div>
        <Button size="sm" render={<Link href="/projects/planning/new" />}>
          <Plus className="size-4" /> Novo projeto
        </Button>
      </div>

      <div className="relative max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar por nome, descrição ou categoria..."
          className="h-9 pl-9"
          aria-label="Buscar projetos planejados"
        />
      </div>

      {filtered.length === 0 ? (
        <Card className="border-border/60">
          <CardContent className="p-0">
            <EmptyState
              icon="folder"
              title={projects.length === 0 ? "Nenhum projeto em planejamento" : "Nenhum projeto encontrado"}
              description={
                projects.length === 0
                  ? "Crie um projeto para transformar uma ideia em um plano estruturado."
                  : "Ajuste a busca ou o filtro de status para ver outros projetos."
              }
              action={
                projects.length === 0 ? (
                  <Button size="sm" render={<Link href="/projects/planning/new" />}>
                    <Plus className="size-4" /> Criar projeto
                  </Button>
                ) : undefined
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => (
            <Card key={project.id} className="border-border/60 transition-all hover:border-border hover:shadow-md">
              <CardContent className="space-y-4 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/projects/planning/${project.id}`} className="line-clamp-1 font-semibold hover:underline">
                      {project.name}
                    </Link>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {project.category || "Sem categoria"} · Criado em {formatDate(project.createdAt)}
                    </p>
                  </div>
                  <StatusPill label={STATUS_LABELS[project.status]} tone={STATUS_TONES[project.status]} />
                </div>

                <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
                  {project.description || "Sem descrição registrada."}
                </p>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Planejamento concluído</span>
                    <span className="font-medium">{project.progress}%</span>
                  </div>
                  <ProgressBar value={project.progress} />
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  <span>{project.features} funcionalidades</span>
                  <span>{project.technologies} tecnologias</span>
                  <span>{project.stages} etapas</span>
                  <span>{project.documents} documentos</span>
                </div>

                <div className="flex items-center gap-2 border-t pt-3">
                  <Button size="sm" render={<Link href={`/projects/planning/${project.id}`} />}>Abrir planejamento</Button>
                  <Button size="sm" variant="ghost" render={<Link href={`/projects/${project.id}`} />}>Projeto</Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  tone = "text-primary",
}: {
  label: string;
  value: number;
  icon: typeof FolderKanban;
  tone?: string;
}) {
  return (
    <Card className="border-border/60">
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">{label}</span>
          <Icon className={`size-4 ${tone}`} />
        </div>
        <p className="mt-2 text-2xl font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}

function formatDate(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("pt-BR");
}
