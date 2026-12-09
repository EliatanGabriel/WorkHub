"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  createGrowthProjectAction,
  createGrowthProjectStepAction,
  createGrowthProjectTaskAction,
  deleteGrowthProjectAction,
  deleteGrowthProjectTaskAction,
  toggleGrowthProjectStepAction,
  toggleGrowthProjectTaskAction,
  updateGrowthProjectAction,
} from "@/modules/growth/actions";
import { listGrowthGoals, listGrowthProjects } from "@/modules/growth/service";
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Folder,
  MoreHorizontal,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from "lucide-react";

type Project = Awaited<ReturnType<typeof listGrowthProjects>>[number];
type Goal = Awaited<ReturnType<typeof listGrowthGoals>>[number];

function ProjectCard({ project, goals, onDelete, onToggleStep, onToggleTask }: { project: Project; goals?: Goal[]; onDelete: () => void; onToggleStep?: (stepId: string) => void; onToggleTask?: (taskId: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const goalCount = goals?.length ?? 0;
  const taskCount = (goals ?? []).reduce((sum, g) => sum + (g.steps?.length ?? 0), 0) ?? 0;

  return (
    <article className="rounded-lg border bg-card p-3 transition-colors hover:border-border">
      <header className="flex items-center gap-3">
        <h3 className="text-sm font-medium truncate">{project.name}</h3>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted"
          aria-label={expanded ? "Recolher" : "Expandir"}
        >
          {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
      </header>
      {expanded && (
        <div className="mt-3 space-y-4">
          <div className="flex items-center gap-2">
            <Tag className="size-3" />
            <span className="text-[10px] text-muted-foreground">{project.category || "Sem categoria"}</span>
          </div>
          <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
            <Calendar className="size-3" /> {goalCount} metas
          </div>
          <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
            <Tag className="size-3" /> {taskCount} tarefas
          </div>
          <div>
            <span className="text-xs font-medium text-muted-foreground">Início</span>
            <span className="text-[10px] text-muted-foreground">{project.startDate || "—"}</span>
          </div>
          <div>
            <span className="text-xs font-medium text-muted-foreground">Prazo</span>
            <span className="text-[10px] text-muted-foreground">{project.dueDate || "—"}</span>
          </div>
          <details className="rounded-lg border bg-muted/20 px-3 py-2">
            <summary className="cursor-pointer text-sm font-medium">Mais opções</summary>
            <div className="mt-2 space-y-1.5">
              <form action={onDelete.bind(null)} className="hidden">
                <input type="hidden" />
              </form>
              <form action={updateGrowthProjectAction.bind(null, project.id)} className="hidden">
                <input type="hidden" />
              </form>
              <form action={deleteGrowthProjectAction.bind(null, project.id)} className="hidden">
                <Button type="submit" variant="ghost" size="sm" className="w-full justify-start text-destructive hover:text-destructive">
                  <Trash2 className="size-3.5" /> Excluir
                </Button>
              </form>
            </div>
          </details>
        </div>
      )}
    </article>
  );
}

export function GrowthProjects({ projects, goals }: { projects: Project[]; goals: Goal[] }) {
  const [createOpen, setCreateOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  useEffect(() => {
    if (!createOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setCreateOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [createOpen]);

  const categories = useMemo(
    () => [...new Set(projects.map((p) => p.category).filter((value): value is string => Boolean(value)))].sort(),
    [projects]
  );

  const filtered = projects.filter((project) => {
    if (categoryFilter && project.category !== categoryFilter) return false;
    const normalized = query.trim().toLowerCase();
    return (
      !normalized ||
      project.name.toLowerCase().includes(normalized) ||
      (project.description && project.description.toLowerCase().includes(normalized))
    );
  });

  async function handleCreate(formData: FormData) {
    await createGrowthProjectAction(formData);
    setCreateOpen(false);
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Projetos pessoais</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Organize projetos, marcos, tarefas e conecte com metas.
          </p>
        </div>
        <Button type="button" onClick={() => setCreateOpen(true)} className="shrink-0">
          + Novo projeto
        </Button>
      </header>

      <section className="rounded-xl border bg-card p-3">
        <div className="grid gap-2 lg:grid-cols-[1fr_1fr_1fr]">
          <div>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Pesquisar projetos"
              className="pl-9"
              aria-label="Pesquisar projetos"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            aria-label="Filtrar por categoria"
          >
            <option value="">Todas as categorias</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section aria-label="Meus projetos" className="space-y-3">
        {filtered.length ? (
          filtered.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              goals={goals}
              onDelete={() => {}}
            />
          ))
        ) : (
          <div className="rounded-xl border border-dashed px-6 py-10 text-center">
            <Folder className="mx-auto size-6 text-muted-foreground" />
            <p className="mt-3 text-sm text-muted-foreground">
              {projects.length ? "Nenhum projeto encontrado." : "Você ainda não possui projetos."}
            </p>
            {!projects.length && (
              <Button type="button" size="sm" className="mt-3">
                Criar meu primeiro projeto
              </Button>
            )}
          </div>
        )}
      </section>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:p-6" onClick={() => setCreateOpen(false)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-project-title"
            className="w-full max-w-xl rounded-xl border bg-card p-4 shadow-2xl sm:p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 id="new-project-title" className="text-lg font-semibold">
                  Novo projeto
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Crie um novo projeto e conecte com suas metas.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setCreateOpen(false)}
                aria-label="Fechar"
              >
                <X className="size-4" />
              </Button>
            </div>
            <form action={handleCreate} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-medium text-muted-foreground">Nome</span>
                  <Input name="name" required placeholder="Ex.: Leitura 2026" autoFocus />
                </label>
                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Categoria</span>
                  <Input name="category" placeholder="Categoria" />
                </label>
                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Data de início</span>
                  <Input name="startDate" type="date" />
                </label>
                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Data de entrega</span>
                  <Input name="dueDate" type="date" />
                </label>
                <label className="space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-medium text-muted-foreground">Descrição</span>
                  <Textarea name="description" placeholder="Descreva o projeto..." />
                </label>
              </div>
              <details className="rounded-lg border bg-muted/20 px-3 py-2">
                <summary className="cursor-pointer text-sm font-medium">Mais opções</summary>
                <div className="mt-3 space-y-3 border-t pt-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground">Metas associadas</span>
                    <select multiple defaultValue="" className="h-32 rounded-md border bg-background px-3 text-sm">
                      {goals.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.title}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </details>
              <div className="flex justify-end gap-2 border-t pt-4">
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit"><CheckCircle2 className="size-4" /> Criar projeto</Button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}