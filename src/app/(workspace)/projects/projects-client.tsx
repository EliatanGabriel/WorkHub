"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Plus, Search, SlidersHorizontal, FolderKanban, CheckCircle2, PauseCircle,
  PlayCircle, CircleDashed, Pencil, Trash2, Calendar, BarChart3,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  createProjectInlineAction,
  deleteProjectInlineAction,
  updateProjectInlineAction,
  updateProjectProgressAction,
} from "@/modules/projects/actions";

export type ProjectItem = {
  id: string;
  name: string;
  description: string | null;
  identifier: string;
  category: string | null;
  status: "not_started" | "active" | "paused" | "completed" | "archived";
  progress: number;
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
  updatedAt: string;
};

type FormState = {
  name: string;
  description: string;
  identifier: string;
  category: string;
  status: ProjectItem["status"];
  progress: number;
  startDate: string;
  endDate: string;
};

const emptyForm: FormState = {
  name: "", description: "", identifier: "", category: "", status: "active",
  progress: 0, startDate: "", endDate: "",
};

function toDateInput(iso: string | null) { return iso ? iso.slice(0, 10) : ""; }
function fmtDate(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString("pt-BR");
}

const STATUS: Record<ProjectItem["status"], { label: string; cls: string; icon: typeof PlayCircle }> = {
  not_started: { label: "Não iniciado", cls: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20", icon: CircleDashed },
  active: { label: "Em andamento", cls: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20", icon: PlayCircle },
  paused: { label: "Pausado", cls: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20", icon: PauseCircle },
  completed: { label: "Concluído", cls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20", icon: CheckCircle2 },
  archived: { label: "Arquivado", cls: "bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-500/20", icon: FolderKanban },
};

function StatusBadge({ status }: { status: ProjectItem["status"] }) {
  const c = STATUS[status] ?? STATUS.active;
  const Icon = c.icon;
  return <Badge variant="outline" className={`text-[11px] ${c.cls}`}><Icon className="mr-1 size-3" />{c.label}</Badge>;
}

function buildFd(f: FormState) {
  const fd = new FormData();
  fd.set("name", f.name.trim());
  fd.set("description", f.description.trim());
  fd.set("identifier", f.identifier.trim().toUpperCase());
  fd.set("category", f.category.trim());
  fd.set("status", f.status);
  fd.set("progress", String(f.progress));
  fd.set("startDate", f.startDate);
  fd.set("endDate", f.endDate);
  fd.set("technologies", "");
  fd.set("repositoryUrl", "");
  fd.set("notes", "");
  return fd;
}

function autoIdentifier(name: string) {
  return name
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 ]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w.slice(0, 4).toUpperCase())
    .join("_")
    .slice(0, 20);
}

function ProjectFormDialog({
  open, onOpenChange, form, setForm, onSubmit, pending, editing,
}: {
  open: boolean; onOpenChange: (v: boolean) => void; form: FormState; setForm: (f: FormState) => void;
  onSubmit: () => void; pending: boolean; editing: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Editar projeto" : "Novo projeto"}</DialogTitle>
          <DialogDescription>{editing ? "Atualize as informações do projeto." : "Preencha o essencial para começar."}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5 sm:col-span-2 block">
              <span className="text-sm font-medium">Nome *</span>
              <Input
                value={form.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setForm({ ...form, name, identifier: editing ? form.identifier : (form.identifier || autoIdentifier(name)) });
                }}
                placeholder="Ex: Site institucional"
                maxLength={120}
                autoFocus
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-sm font-medium">Identificador *</span>
              <Input
                value={form.identifier}
                onChange={(e) => setForm({ ...form, identifier: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "") })}
                placeholder="EX: SITE"
                maxLength={20}
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-sm font-medium">Categoria</span>
              <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Ex: Pessoal" maxLength={80} />
            </label>
          </div>
          <label className="space-y-1.5 block">
            <span className="text-sm font-medium">Descrição</span>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Objetivo do projeto..."
              rows={2}
              maxLength={2000}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-sm font-medium">Status</span>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as FormState["status"] })} className="h-9 w-full rounded-md border bg-background px-3 text-sm">
                <option value="not_started">Não iniciado</option>
                <option value="active">Em andamento</option>
                <option value="paused">Pausado</option>
                <option value="completed">Concluído</option>
                <option value="archived">Arquivado</option>
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium">Progresso: {form.progress}%</span>
              <input type="range" min={0} max={100} value={form.progress} onChange={(e) => setForm({ ...form, progress: Number(e.target.value) })} className="w-full accent-primary" />
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium">Data de início</span>
              <Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium">Prazo</span>
              <Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            </label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>Cancelar</Button>
          <Button onClick={onSubmit} disabled={pending || !form.name.trim() || !form.identifier.trim()}>
            {pending ? "Salvando..." : editing ? "Salvar alterações" : "Criar projeto"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type View = "all" | "not_started" | "active" | "paused" | "completed";
type Sort = "created_desc" | "end_asc" | "progress_desc" | "progress_asc";

export function ProjectsClient({ projects }: { projects: ProjectItem[] }) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("all");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [sort, setSort] = useState<Sort>("created_desc");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectItem | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<ProjectItem | null>(null);
  const [pending, start] = useTransition();

  const categories = useMemo(() => Array.from(new Set(projects.map((p) => p.category).filter(Boolean) as string[])).sort((a,b) => a.localeCompare(b)), [projects]);

  const stats = useMemo(() => {
    const total = projects.filter((p) => p.status !== "archived").length;
    const active = projects.filter((p) => p.status === "active").length;
    const completed = projects.filter((p) => p.status === "completed").length;
    const paused = projects.filter((p) => p.status === "paused").length;
    const visible = projects.filter((p) => p.status !== "archived");
    const avgProgress = visible.length ? Math.round(visible.reduce((a, p) => a + p.progress, 0) / visible.length) : 0;
    return { total, active, completed, paused, avgProgress };
  }, [projects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = projects.filter((p) => {
      if (view !== "all" && p.status !== view) return false;
      if (view === "all" && p.status === "archived") return false;
      if (categoryFilter !== "ALL" && p.category !== categoryFilter) return false;
      if (q && !`${p.name} ${p.identifier} ${p.description ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
    out.sort((a, b) => {
      if (sort === "end_asc") {
        const ad = a.endDate ? new Date(a.endDate).getTime() : Infinity;
        const bd = b.endDate ? new Date(b.endDate).getTime() : Infinity;
        if (ad !== bd) return ad - bd;
      }
      if (sort === "progress_desc") return b.progress - a.progress;
      if (sort === "progress_asc") return a.progress - b.progress;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return out;
  }, [projects, query, view, categoryFilter, sort]);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setOpen(true); };
  const openEdit = (p: ProjectItem) => {
    setEditing(p);
    setForm({
      name: p.name, description: p.description ?? "", identifier: p.identifier, category: p.category ?? "",
      status: p.status, progress: p.progress, startDate: toDateInput(p.startDate), endDate: toDateInput(p.endDate),
    });
    setOpen(true);
  };

  const onSubmit = () => {
    if (!form.name.trim()) { toast.error("Informe o nome do projeto"); return; }
    if (!form.identifier.trim()) { toast.error("Informe o identificador"); return; }
    const fd = buildFd(form);
    start(async () => {
      try {
        if (editing) { await updateProjectInlineAction(editing.id, fd); toast.success("Projeto atualizado"); }
        else { await createProjectInlineAction(fd); toast.success("Projeto criado"); }
        setOpen(false);
      } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível salvar"); }
    });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    start(async () => {
      try { await deleteProjectInlineAction(deleteTarget.id); toast.success("Projeto excluído"); setDeleteTarget(null); }
      catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao excluir"); }
    });
  };

  const quickProgress = (p: ProjectItem, value: number) => {
    const fd = new FormData();
    fd.set("progress", String(value));
    start(async () => {
      try { await updateProjectProgressAction(p.id, fd); }
      catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao atualizar progresso"); }
    });
  };

  const views: { id: View; label: string; count: number }[] = [
    { id: "all", label: "Todos", count: projects.filter((p) => p.status !== "archived").length },
    { id: "active", label: "Em andamento", count: stats.active },
    { id: "not_started", label: "Não iniciados", count: projects.filter((p) => p.status === "not_started").length },
    { id: "paused", label: "Pausados", count: stats.paused },
    { id: "completed", label: "Concluídos", count: stats.completed },
  ];

  return (
    <div className="space-y-6" suppressHydrationWarning>
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
        <Card className="border-border/60"><CardContent className="p-4">
          <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Total</span><FolderKanban className="size-4 text-primary" /></div>
          <p className="mt-2 text-2xl font-semibold">{stats.total}</p>
        </CardContent></Card>
        <Card className="border-border/60"><CardContent className="p-4">
          <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Em andamento</span><PlayCircle className="size-4 text-blue-500" /></div>
          <p className="mt-2 text-2xl font-semibold text-blue-600 dark:text-blue-400">{stats.active}</p>
        </CardContent></Card>
        <Card className="border-border/60"><CardContent className="p-4">
          <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Concluídos</span><CheckCircle2 className="size-4 text-emerald-500" /></div>
          <p className="mt-2 text-2xl font-semibold text-emerald-600 dark:text-emerald-400">{stats.completed}</p>
        </CardContent></Card>
        <Card className="border-border/60"><CardContent className="p-4">
          <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Pausados</span><PauseCircle className="size-4 text-amber-500" /></div>
          <p className="mt-2 text-2xl font-semibold text-amber-600 dark:text-amber-400">{stats.paused}</p>
        </CardContent></Card>
        <Card className="border-border/60 col-span-2 lg:col-span-1"><CardContent className="p-4">
          <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Progresso geral</span><span className="text-xs font-medium">{stats.avgProgress}%</span></div>
          <p className="mt-2 text-2xl font-semibold">{stats.avgProgress}%</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all duration-500" style={{ width: `${stats.avgProgress}%` }} /></div>
        </CardContent></Card>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {views.map((v) => (
            <Button key={v.id} size="sm" variant={view === v.id ? "default" : "outline"} onClick={() => setView(v.id)} className="h-8">
              {v.label}
              <span className={`ml-1.5 rounded-full px-1.5 text-[10px] ${view === v.id ? "bg-primary-foreground/20" : "bg-muted text-muted-foreground"}`}>{v.count}</span>
            </Button>
          ))}
        </div>
        <Button onClick={openCreate} size="sm"><Plus className="size-4" />Novo projeto</Button>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-card/40 p-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nome..." className="pl-9 h-9" aria-label="Buscar projetos" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SlidersHorizontal className="size-4 text-muted-foreground hidden sm:block" />
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="h-9 rounded-md border bg-background px-3 text-sm" aria-label="Filtrar por categoria">
            <option value="ALL">Todas categorias</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-9 rounded-md border bg-background px-3 text-sm" aria-label="Ordenar">
            <option value="created_desc">Mais recentes</option>
            <option value="end_asc">Prazo mais próximo</option>
            <option value="progress_desc">Maior progresso</option>
            <option value="progress_asc">Menor progresso</option>
          </select>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filtered.length > 0 ? filtered.map((p) => (
          <Card key={p.id} className="group border-border/60 transition-all hover:border-border hover:shadow-sm">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <Link href={`/projects/${p.id}`} className="font-medium leading-snug hover:underline line-clamp-1">{p.name}</Link>
                  <p className="text-xs text-muted-foreground">{p.identifier}{p.category ? ` · ${p.category}` : ""}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                  <Button variant="ghost" size="icon-sm" onClick={() => openEdit(p)} aria-label="Editar projeto"><Pencil className="size-4" /></Button>
                  <Button variant="ghost" size="icon-sm" onClick={() => setDeleteTarget(p)} aria-label="Excluir projeto" className="text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></Button>
                </div>
              </div>

              {p.description && <p className="text-sm text-muted-foreground line-clamp-2">{p.description}</p>}

              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={p.status} />
                {p.endDate && (
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Calendar className="size-3" />{fmtDate(p.endDate)}
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><BarChart3 className="size-3" />Progresso</span>
                  <span className="font-medium text-foreground">{p.progress}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full bg-primary transition-all duration-500" style={{ width: `${p.progress}%` }} />
                </div>
                <input
                  type="range" min={0} max={100} value={p.progress}
                  onChange={(e) => quickProgress(p, Number(e.target.value))}
                  className="w-full accent-primary h-1.5 cursor-pointer opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                  aria-label={`Progresso de ${p.name}`}
                  disabled={pending}
                />
              </div>
            </CardContent>
          </Card>
        )) : projects.filter((p) => p.status !== "archived").length === 0 ? (
          <Card className="border-dashed border-border/70 md:col-span-2 xl:col-span-3"><CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <div className="mb-4 rounded-full bg-primary/10 p-3 text-primary"><FolderKanban className="size-6" /></div>
            <h3 className="text-base font-semibold">Nenhum projeto ainda</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">Crie seu primeiro projeto para organizar demandas, tarefas e progresso em um só lugar.</p>
            <Button onClick={openCreate} className="mt-5"><Plus className="size-4" />Criar primeiro projeto</Button>
          </CardContent></Card>
        ) : (
          <Card className="border-dashed border-border/70 md:col-span-2 xl:col-span-3"><CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-3 rounded-full bg-muted p-3 text-muted-foreground"><Search className="size-5" /></div>
            <h3 className="text-base font-medium">Nenhum projeto encontrado</h3>
            <p className="mt-1 text-sm text-muted-foreground">Tente ajustar os filtros ou a busca.</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => { setQuery(""); setCategoryFilter("ALL"); setView("all"); }}>Limpar filtros</Button>
          </CardContent></Card>
        )}
      </div>

      <ProjectFormDialog open={open} onOpenChange={setOpen} form={form} setForm={setForm} onSubmit={onSubmit} pending={pending} editing={!!editing} />

      <Dialog open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir projeto?</DialogTitle>
            <DialogDescription>{deleteTarget ? <>O projeto <span className="font-medium text-foreground">&ldquo;{deleteTarget.name}&rdquo;</span> será removido permanentemente.</> : null}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={pending}>Cancelar</Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={pending}>{pending ? "Excluindo..." : "Excluir"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
