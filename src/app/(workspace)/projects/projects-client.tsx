"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Plus, Search, SlidersHorizontal, FolderKanban, CheckCircle2, PauseCircle,
  PlayCircle, CircleDashed, Pencil, Trash2, Calendar,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FormSelect } from "@/components/shared/form-select";
import {
  createProjectInlineAction,
  deleteProjectInlineAction,
  updateProjectInlineAction,
} from "@/modules/projects/actions";

export type ProjectItem = {
  id: string;
  name: string;
  description: string | null;
  identifier: string;
  category: string | null;
  status: "not_started" | "active" | "paused" | "completed" | "archived";
  link1: string | null;
  link2: string | null;
  link3: string | null;
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
  updatedAt: string;
  health?: { score: number | null; level: "healthy" | "attention" | "critical" | "unknown" };
};

type FormState = {
  name: string;
  description: string;
  identifier: string;
  category: string;
  status: ProjectItem["status"];
  link1: string;
  link2: string;
  link3: string;
  startDate: string;
  endDate: string;
};

const emptyForm: FormState = {
  name: "", description: "", identifier: "", category: "", status: "active",
  link1: "", link2: "", link3: "", startDate: "", endDate: "",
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

const HEALTH_META: Record<string, { label: string; cls: string }> = {
  healthy: { label: "Saudável", cls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20" },
  attention: { label: "Atenção", cls: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20" },
  critical: { label: "Crítico", cls: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20" },
  unknown: { label: "Sem dados", cls: "bg-muted text-muted-foreground border-border" },
};

function HealthBadge({ health }: { health?: ProjectItem["health"] }) {
  if (!health) return null;
  const meta = HEALTH_META[health.level] ?? HEALTH_META.unknown;
  return <Badge variant="outline" className={`text-[11px] ${meta.cls}`}>Saúde: {health.score === null ? meta.label : `${meta.label} · ${health.score}`}</Badge>;
}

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
  fd.set("startDate", f.startDate);
  fd.set("endDate", f.endDate);
  fd.set("technologies", "");
  fd.set("link1", f.link1.trim());
  fd.set("link2", f.link2.trim());
  fd.set("link3", f.link3.trim());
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
              <FormSelect value={form.status} onValueChange={(v) => setForm({ ...form, status: v as FormState["status"] })} ariaLabel="Status" triggerClassName="h-9" options={[{ value: "not_started", label: "Não iniciado" }, { value: "active", label: "Em andamento" }, { value: "paused", label: "Pausado" }, { value: "completed", label: "Concluído" }, { value: "archived", label: "Arquivado" }]} />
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
          <div className="space-y-1.5">
            <span className="text-sm font-medium">Links</span>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input value={form.link1} onChange={(e) => setForm({ ...form, link1: e.target.value })} placeholder="Link 1 — https://..." aria-label="Link 1" />
              <Input value={form.link2} onChange={(e) => setForm({ ...form, link2: e.target.value })} placeholder="Link 2 — https://..." aria-label="Link 2" />
              <Input value={form.link3} onChange={(e) => setForm({ ...form, link3: e.target.value })} placeholder="Link 3 — https://..." aria-label="Link 3" />
            </div>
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
type Sort = "created_desc" | "end_asc";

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
    return { total, active, completed, paused };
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
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return out;
  }, [projects, query, view, categoryFilter, sort]);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setOpen(true); };
  const openEdit = (p: ProjectItem) => {
    setEditing(p);
    setForm({
      name: p.name, description: p.description ?? "", identifier: p.identifier, category: p.category ?? "",
      status: p.status, link1: p.link1 ?? "", link2: p.link2 ?? "", link3: p.link3 ?? "",
      startDate: toDateInput(p.startDate), endDate: toDateInput(p.endDate),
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

  const views: { id: View; label: string; count: number }[] = [
    { id: "all", label: "Todos", count: projects.filter((p) => p.status !== "archived").length },
    { id: "active", label: "Em andamento", count: stats.active },
    { id: "not_started", label: "Não iniciados", count: projects.filter((p) => p.status === "not_started").length },
    { id: "paused", label: "Pausados", count: stats.paused },
    { id: "completed", label: "Concluídos", count: stats.completed },
  ];

  return (
    <div className="space-y-6" suppressHydrationWarning>
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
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
          <FormSelect value={categoryFilter} onValueChange={setCategoryFilter} ariaLabel="Filtrar por categoria" triggerClassName="h-9 w-48" options={[{ value: "ALL", label: "Todas categorias" }, ...categories.map((c) => ({ value: c, label: c }))]} />
          <FormSelect value={sort} onValueChange={(v) => setSort(v as Sort)} ariaLabel="Ordenar" triggerClassName="h-9 w-48" options={[{ value: "created_desc", label: "Mais recentes" }, { value: "end_asc", label: "Prazo mais próximo" }]} />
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
                <span className="flex flex-wrap items-center gap-1.5"><StatusBadge status={p.status} /><HealthBadge health={p.health} /></span>
                {p.endDate && (
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Calendar className="size-3" />{fmtDate(p.endDate)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 border-t pt-3">
                <Link href={`/projects/planning/${p.id}`} className="text-xs font-medium text-primary hover:underline">Abrir planejamento</Link>
              </div>

            </CardContent>
          </Card>
        )) : projects.filter((p) => p.status !== "archived").length === 0 ? (
          <Card className="border-dashed border-border/70 md:col-span-2 xl:col-span-3"><CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <div className="mb-4 rounded-full bg-primary/10 p-3 text-primary"><FolderKanban className="size-6" /></div>
            <h3 className="text-base font-semibold">Nenhum projeto ainda</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">Crie seu primeiro projeto para organizar bugs, tarefas e links em um só lugar.</p>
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
