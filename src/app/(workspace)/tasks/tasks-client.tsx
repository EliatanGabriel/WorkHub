"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Plus, Search, SlidersHorizontal, CheckCircle2, Circle, Clock, AlertCircle,
  ListTodo, Calendar, Trash2, Pencil, Tag,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { createTaskInlineAction, deleteTaskInlineAction, setTaskStatusAction, updateTaskInlineAction } from "@/modules/tasks/actions";

export type TaskItem = {
  id: string; title: string; description: string | null;
  status: "A_FAZER" | "EM_ANDAMENTO" | "CONCLUIDA" | "CANCELADA";
  priority: "BAIXA" | "MEDIA" | "ALTA" | "CRITICA";
  type: "PROFISSIONAL" | "PESSOAL" | "ACADEMICO" | "OUTRO";
  dueDate: string | null; dueTime: string | null;
  categoryId: string | null; categoryName: string | null; categoryColor: string | null;
  projectId: string | null; projectName: string | null;
  assigneeId: string | null; assigneeName: string | null;
  milestoneId: string | null; demandId: string | null; parentTaskId: string | null;
  estimatedMinutes: number | null; createdAt: string; isOverdue: boolean; isToday: boolean;
};
type Opt = { id: string; name: string };
type CategoryOpt = { id: string; name: string; color: string };

type FormState = {
  title: string; description: string; priority: TaskItem["priority"]; status: TaskItem["status"];
  dueDate: string; dueTime: string; categoryId: string; type: TaskItem["type"]; projectId: string;
};

const emptyForm: FormState = { title: "", description: "", priority: "MEDIA", status: "A_FAZER", dueDate: "", dueTime: "", categoryId: "", type: "PROFISSIONAL", projectId: "" };

function toDateInput(iso: string | null) { return iso ? iso.slice(0, 10) : ""; }
function fmtDate(iso: string | null) { if (!iso) return null; const d = new Date(iso); return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString("pt-BR"); }
const PRIORITY: Record<TaskItem["priority"], { label: string; cls: string; dot: string }> = {
  BAIXA: { label: "Baixa", cls: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20", dot: "bg-slate-400" },
  MEDIA: { label: "Média", cls: "bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20", dot: "bg-sky-500" },
  ALTA: { label: "Alta", cls: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20", dot: "bg-amber-500" },
  CRITICA: { label: "Crítica", cls: "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20", dot: "bg-rose-500" },
};
const STATUS: Record<TaskItem["status"], { label: string; cls: string }> = {
  A_FAZER: { label: "A fazer", cls: "bg-muted text-muted-foreground border-border" },
  EM_ANDAMENTO: { label: "Em andamento", cls: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20" },
  CONCLUIDA: { label: "Concluída", cls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20" },
  CANCELADA: { label: "Cancelada", cls: "bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-500/20" },
};

function PriorityBadge({ p }: { p: TaskItem["priority"] }) {
  const c = PRIORITY[p];
  return <Badge variant="outline" className={`text-[11px] ${c.cls}`}><span className={`mr-1 inline-block size-1.5 rounded-full ${c.dot}`} />{c.label}</Badge>;
}
function StatusBadge({ s, overdue }: { s: TaskItem["status"]; overdue: boolean }) {
  if (overdue) return <Badge variant="outline" className="text-[11px] bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20">Atrasada</Badge>;
  const c = STATUS[s];
  return <Badge variant="outline" className={`text-[11px] ${c.cls}`}>{c.label}</Badge>;
}

function buildFd(f: FormState) {
  const fd = new FormData();
  fd.set("title", f.title.trim());
  fd.set("description", f.description.trim());
  fd.set("priority", f.priority);
  fd.set("status", f.status);
  fd.set("dueDate", f.dueDate);
  fd.set("dueTime", f.dueTime);
  fd.set("categoryId", f.categoryId);
  fd.set("type", f.type);
  fd.set("projectId", f.projectId);
  fd.set("demandId", ""); fd.set("milestoneId", ""); fd.set("assigneeId", ""); fd.set("parentTaskId", ""); fd.set("startDate", ""); fd.set("estimatedMinutes", ""); fd.set("notes", "");
  return fd;
}

function TaskRow({
  task, onEdit, onDelete, onToggle, onReopen, busy,
}: {
  task: TaskItem; onEdit: (t: TaskItem) => void; onDelete: (t: TaskItem) => void;
  onToggle: (t: TaskItem) => void; onReopen: (t: TaskItem) => void; busy: boolean;
}) {
  const done = task.status === "CONCLUIDA";
  const cancelled = task.status === "CANCELADA";
  const overdue = task.isOverdue;
  return (
    <div className={`group flex items-start gap-3 rounded-lg border border-border/60 bg-card p-4 transition-all hover:border-border hover:shadow-sm ${done || cancelled ? "opacity-75" : ""}`}>
      <button
        type="button"
        onClick={() => (done ? onReopen(task) : onToggle(task))}
        disabled={busy || cancelled}
        className={`mt-0.5 shrink-0 rounded-full transition-colors ${done ? "text-emerald-500 hover:text-emerald-600" : "text-muted-foreground/50 hover:text-primary"} disabled:opacity-40`}
        aria-label={done ? "Reabrir tarefa" : "Concluir tarefa"}
        title={done ? "Reabrir tarefa" : "Marcar como concluída"}
      >
        {done ? <CheckCircle2 className="size-5" /> : <Circle className="size-5" />}
      </button>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-start gap-x-2 gap-y-1">
          <Link href={`/tasks/${task.id}`} className={`font-medium leading-snug hover:underline ${done ? "text-muted-foreground line-through" : ""}`}>
            {task.title}
          </Link>
          {task.isToday && !done && !overdue && <Badge variant="outline" className="text-[10px] bg-primary/5 text-primary border-primary/20">Hoje</Badge>}
        </div>
        {task.description && <p className="line-clamp-1 text-sm text-muted-foreground">{task.description}</p>}
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <PriorityBadge p={task.priority} />
          <StatusBadge s={task.status} overdue={overdue} />
          {task.categoryName && (
            <span className="inline-flex items-center gap-1 rounded-full border border-border/60 px-2 py-0.5">
              <span className="size-1.5 rounded-full" style={{ backgroundColor: task.categoryColor ?? "#94a3b8" }} />
              {task.categoryName}
            </span>
          )}
          {task.dueDate && (
            <span className={`inline-flex items-center gap-1 ${overdue ? "text-rose-600 dark:text-rose-400 font-medium" : ""}`}>
              <Calendar className="size-3" />
              {fmtDate(task.dueDate)}{task.dueTime ? ` ${task.dueTime}` : ""}
            </span>
          )}
          {task.projectName && <span className="inline-flex items-center gap-1"><Tag className="size-3" />{task.projectName}</span>}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
        <Button variant="ghost" size="icon-sm" onClick={() => onEdit(task)} aria-label="Editar tarefa"><Pencil className="size-4" /></Button>
        <Button variant="ghost" size="icon-sm" onClick={() => onDelete(task)} aria-label="Excluir tarefa" className="text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></Button>
      </div>
    </div>
  );
}

function TaskFormDialog({
  open, onOpenChange, form, setForm, categories, projects, onSubmit, pending, editing,
}: {
  open: boolean; onOpenChange: (v: boolean) => void; form: FormState; setForm: (f: FormState) => void;
  categories: CategoryOpt[]; projects: Opt[]; onSubmit: () => void; pending: boolean; editing: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Editar tarefa" : "Nova tarefa"}</DialogTitle>
          <DialogDescription>{editing ? "Atualize os detalhes da tarefa." : "Adicione o essencial. Você pode detalhar depois."}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <label className="space-y-1.5 block">
            <span className="text-sm font-medium">Título *</span>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex: Revisar proposta" maxLength={200} autoFocus />
          </label>
          <label className="space-y-1.5 block">
            <span className="text-sm font-medium">Descrição</span>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Detalhes opcionais..."
              rows={2}
              maxLength={5000}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-sm font-medium">Prioridade</span>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as FormState["priority"] })} className="h-9 w-full rounded-md border bg-background px-3 text-sm">
                <option value="BAIXA">Baixa</option><option value="MEDIA">Média</option><option value="ALTA">Alta</option><option value="CRITICA">Crítica</option>
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium">Status</span>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as FormState["status"] })} className="h-9 w-full rounded-md border bg-background px-3 text-sm">
                <option value="A_FAZER">A fazer</option><option value="EM_ANDAMENTO">Em andamento</option><option value="CONCLUIDA">Concluída</option><option value="CANCELADA">Cancelada</option>
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium">Prazo</span>
              <Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium">Horário</span>
              <Input type="time" value={form.dueTime} onChange={(e) => setForm({ ...form, dueTime: e.target.value })} />
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium">Categoria</span>
              <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="h-9 w-full rounded-md border bg-background px-3 text-sm">
                <option value="">Sem categoria</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium">Projeto</span>
              <select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })} className="h-9 w-full rounded-md border bg-background px-3 text-sm">
                <option value="">Sem projeto</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>Cancelar</Button>
          <Button onClick={onSubmit} disabled={pending || !form.title.trim()}>{pending ? "Salvando..." : editing ? "Salvar alterações" : "Criar tarefa"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type View = "all" | "today" | "upcoming" | "overdue" | "completed";
type Sort = "priority_date" | "date_asc" | "date_desc";

export function TasksClient({
  tasks, categories, projects,
}: {
  tasks: TaskItem[]; categories: CategoryOpt[]; projects: Opt[]; users: Opt[]; milestones: Opt[]; demands: { id: string; title: string }[];
}) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("all");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sort, setSort] = useState<Sort>("priority_date");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<TaskItem | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<TaskItem | null>(null);
  const [pending, start] = useTransition();

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === "CONCLUIDA").length;
    const pendingCount = tasks.filter((t) => t.status !== "CONCLUIDA" && t.status !== "CANCELADA").length;
    const overdue = tasks.filter((t) => t.isOverdue).length;
    const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, pending: pendingCount, completed, overdue, progress };
  }, [tasks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = new Date(); now.setHours(0,0,0,0);
    const out = tasks.filter((t) => {
      if (view === "today" && !t.isToday) return false;
      if (view === "upcoming") {
        if (!t.dueDate) return false;
        const d = new Date(t.dueDate); d.setHours(0,0,0,0);
        if (d.getTime() <= now.getTime()) return false;
        if (t.status === "CONCLUIDA" || t.status === "CANCELADA") return false;
      }
      if (view === "overdue" && !t.isOverdue) return false;
      if (view === "completed" && t.status !== "CONCLUIDA") return false;
      if (priorityFilter !== "ALL" && t.priority !== priorityFilter) return false;
      if (categoryFilter !== "ALL" && t.categoryId !== categoryFilter) return false;
      if (statusFilter !== "ALL") {
        if (statusFilter === "OVERDUE" && !t.isOverdue) return false;
        if (statusFilter !== "OVERDUE" && t.status !== statusFilter) return false;
      }
      if (q && !`${t.title} ${t.description ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const pRank: Record<string, number> = { CRITICA: 0, ALTA: 1, MEDIA: 2, BAIXA: 3 };
    out.sort((a, b) => {
      if (sort === "date_asc" || sort === "date_desc") {
        const ad = a.dueDate ? new Date(a.dueDate).getTime() : (sort === "date_asc" ? Infinity : -Infinity);
        const bd = b.dueDate ? new Date(b.dueDate).getTime() : (sort === "date_asc" ? Infinity : -Infinity);
        return sort === "date_asc" ? ad - bd : bd - ad;
      }
      const pa = pRank[a.priority] ?? 9, pb = pRank[b.priority] ?? 9;
      if (pa !== pb) return pa - pb;
      const ad = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
      const bd = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
      if (ad !== bd) return ad - bd;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return out;
  }, [tasks, query, view, priorityFilter, categoryFilter, statusFilter, sort]);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setOpen(true); };
  const openEdit = (t: TaskItem) => {
    setEditing(t);
    setForm({ title: t.title, description: t.description ?? "", priority: t.priority, status: t.status, dueDate: toDateInput(t.dueDate), dueTime: t.dueTime ?? "", categoryId: t.categoryId ?? "", type: t.type, projectId: t.projectId ?? "" });
    setOpen(true);
  };

  const onSubmit = () => {
    if (!form.title.trim()) { toast.error("Informe o título da tarefa"); return; }
    const fd = buildFd(form);
    start(async () => {
      try {
        if (editing) {
          await updateTaskInlineAction(editing.id, fd);
          toast.success("Tarefa atualizada");
        } else {
          await createTaskInlineAction(fd);
          toast.success("Tarefa criada");
        }
        setOpen(false);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Não foi possível salvar");
      }
    });
  };

  const toggleDone = (t: TaskItem) => start(async () => {
    try { await setTaskStatusAction(t.id, "CONCLUIDA"); toast.success("Tarefa concluída"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao concluir"); }
  });
  const reopen = (t: TaskItem) => start(async () => {
    try { await setTaskStatusAction(t.id, "A_FAZER"); toast.success("Tarefa reaberta"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao reabrir"); }
  });
  const confirmDelete = () => {
    if (!deleteTarget) return;
    start(async () => {
      try { await deleteTaskInlineAction(deleteTarget.id); toast.success("Tarefa excluída"); setDeleteTarget(null); }
      catch (e) { toast.error(e instanceof Error ? e.message : "Erro ao excluir"); }
    });
  };

  const views: { id: View; label: string; count: number }[] = [
    { id: "all", label: "Todas", count: tasks.length },
    { id: "today", label: "Hoje", count: tasks.filter((t) => t.isToday && t.status !== "CONCLUIDA" && t.status !== "CANCELADA").length },
    { id: "upcoming", label: "Próximas", count: tasks.filter((t) => { if (!t.dueDate || t.status === "CONCLUIDA" || t.status === "CANCELADA") return false; const d = new Date(t.dueDate); d.setHours(0,0,0,0); const n = new Date(); n.setHours(0,0,0,0); return d.getTime() > n.getTime(); }).length },
    { id: "overdue", label: "Atrasadas", count: stats.overdue },
    { id: "completed", label: "Concluídas", count: stats.completed },
  ];

  return (
    <div className="space-y-6" suppressHydrationWarning>
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
        <Card className="border-border/60"><CardContent className="p-4">
          <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Total</span><ListTodo className="size-4 text-primary" /></div>
          <p className="mt-2 text-2xl font-semibold">{stats.total}</p>
        </CardContent></Card>
        <Card className="border-border/60"><CardContent className="p-4">
          <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Pendentes</span><Clock className="size-4 text-amber-500" /></div>
          <p className="mt-2 text-2xl font-semibold text-amber-600 dark:text-amber-400">{stats.pending}</p>
        </CardContent></Card>
        <Card className="border-border/60"><CardContent className="p-4">
          <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Concluídas</span><CheckCircle2 className="size-4 text-emerald-500" /></div>
          <p className="mt-2 text-2xl font-semibold text-emerald-600 dark:text-emerald-400">{stats.completed}</p>
        </CardContent></Card>
        <Card className="border-border/60"><CardContent className="p-4">
          <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Atrasadas</span><AlertCircle className="size-4 text-rose-500" /></div>
          <p className="mt-2 text-2xl font-semibold text-rose-600 dark:text-rose-400">{stats.overdue}</p>
        </CardContent></Card>
        <Card className="border-border/60 col-span-2 lg:col-span-1"><CardContent className="p-4">
          <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Progresso</span><span className="text-xs font-medium">{stats.progress}%</span></div>
          <p className="mt-2 text-2xl font-semibold">{stats.progress}%</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all duration-500" style={{ width: `${stats.progress}%` }} /></div>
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
        <Button onClick={openCreate} size="sm"><Plus className="size-4" />Nova tarefa</Button>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-card/40 p-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por título..." className="pl-9 h-9" aria-label="Buscar tarefas" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SlidersHorizontal className="size-4 text-muted-foreground hidden sm:block" />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-9 rounded-md border bg-background px-3 text-sm" aria-label="Filtrar por status">
            <option value="ALL">Todos status</option>
            <option value="A_FAZER">A fazer</option><option value="EM_ANDAMENTO">Em andamento</option>
            <option value="CONCLUIDA">Concluída</option><option value="CANCELADA">Cancelada</option><option value="OVERDUE">Atrasada</option>
          </select>
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="h-9 rounded-md border bg-background px-3 text-sm" aria-label="Filtrar por prioridade">
            <option value="ALL">Todas prioridades</option>
            <option value="CRITICA">Crítica</option><option value="ALTA">Alta</option><option value="MEDIA">Média</option><option value="BAIXA">Baixa</option>
          </select>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="h-9 rounded-md border bg-background px-3 text-sm" aria-label="Filtrar por categoria">
            <option value="ALL">Todas categorias</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-9 rounded-md border bg-background px-3 text-sm" aria-label="Ordenar">
            <option value="priority_date">Prioridade + prazo</option>
            <option value="date_asc">Prazo mais próximo</option>
            <option value="date_desc">Prazo mais distante</option>
          </select>
        </div>
      </div>

      <div className="space-y-2">
        {filtered.length > 0 ? filtered.map((t) => (
          <TaskRow key={t.id} task={t} onEdit={openEdit} onDelete={setDeleteTarget} onToggle={toggleDone} onReopen={reopen} busy={pending} />
        )) : tasks.length === 0 ? (
          <Card className="border-dashed border-border/70"><CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <div className="mb-4 rounded-full bg-primary/10 p-3 text-primary"><ListTodo className="size-6" /></div>
            <h3 className="text-base font-semibold">Nenhuma tarefa ainda</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">Comece adicionando o que você precisa fazer. Mantenha simples e foque no que importa.</p>
            <Button onClick={openCreate} className="mt-5"><Plus className="size-4" />Criar primeira tarefa</Button>
          </CardContent></Card>
        ) : (
          <Card className="border-dashed border-border/70"><CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-3 rounded-full bg-muted p-3 text-muted-foreground"><Search className="size-5" /></div>
            <h3 className="text-base font-medium">Nenhuma tarefa encontrada</h3>
            <p className="mt-1 text-sm text-muted-foreground">Tente ajustar os filtros ou a busca.</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => { setQuery(""); setStatusFilter("ALL"); setPriorityFilter("ALL"); setCategoryFilter("ALL"); setView("all"); }}>Limpar filtros</Button>
          </CardContent></Card>
        )}
      </div>

      <TaskFormDialog open={open} onOpenChange={setOpen} form={form} setForm={setForm} categories={categories} projects={projects} onSubmit={onSubmit} pending={pending} editing={!!editing} />

      <Dialog open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir tarefa?</DialogTitle>
            <DialogDescription>{deleteTarget ? <>A tarefa <span className="font-medium text-foreground">&ldquo;{deleteTarget.title}&rdquo;</span> será removida permanentemente.</> : null}</DialogDescription>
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
