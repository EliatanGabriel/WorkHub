"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  Target, TrendingUp, CheckCircle2, Clock, Plus, Pencil, Trash2,
  Calendar, Folder, Flag, Search, SlidersHorizontal,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { createGoalAction, deleteGoalAction, updateGoalAction, updateGoalProgressAction } from "@/modules/goals/actions";

export type GoalHistoryItem = { id: string; fromValue: number; toValue: number; note: string | null; createdAt: string };
export type GoalItem = {
  id: string; title: string; description: string | null; type: "PAGES" | "BOOLEAN";
  scope: "PERSONAL" | "PROJECT"; projectId: string | null; projectName: string | null;
  category: string; unit: string; targetValue: number; currentValue: number;
  startDate: string | null; dueDate: string | null; status: "ACTIVE" | "COMPLETED" | "ARCHIVED";
  completedAt: string | null; isOverdue: boolean; history: GoalHistoryItem[];
};

type ProjectOpt = { id: string; name: string };
type FormState = {
  title: string; description: string; type: "PAGES" | "BOOLEAN"; scope: "PERSONAL" | "PROJECT";
  projectId: string; category: string; unit: string; targetValue: string; currentValue: string;
  startDate: string; dueDate: string;
};

const emptyForm: FormState = {
  title: "", description: "", type: "PAGES", scope: "PERSONAL", projectId: "",
  category: "Geral", unit: "páginas", targetValue: "100", currentValue: "0", startDate: "", dueDate: "",
};

function toDateInput(iso: string | null) { return iso ? iso.slice(0, 10) : ""; }
function formatDate(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("pt-BR");
}
function progressOf(g: GoalItem) {
  if (g.targetValue <= 0) return 0;
  return Math.min(100, Math.round((g.currentValue / g.targetValue) * 100));
}
function statusOf(g: GoalItem) {
  if (g.status === "COMPLETED") return "COMPLETED" as const;
  if (g.isOverdue) return "OVERDUE" as const;
  return "ACTIVE" as const;
}

function StatusBadge({ g }: { g: GoalItem }) {
  const s = statusOf(g);
  if (s === "COMPLETED") return <Badge className="bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400 border-emerald-500/20">Concluída</Badge>;
  if (s === "OVERDUE") return <Badge className="bg-rose-500/15 text-rose-700 hover:bg-rose-500/15 dark:text-rose-400 border-rose-500/20">Atrasada</Badge>;
  return <Badge className="bg-amber-500/15 text-amber-700 hover:bg-amber-500/15 dark:text-amber-400 border-amber-500/20">Em andamento</Badge>;
}

function ProgressBar({ value, completed, overdue }: { value: number; completed: boolean; overdue: boolean }) {
  const color = completed ? "bg-emerald-500" : overdue ? "bg-rose-500" : "bg-primary";
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${value}%` }} />
    </div>
  );
}

function buildFormData(f: FormState) {
  const fd = new FormData();
  fd.set("title", f.title.trim());
  fd.set("description", f.description.trim());
  fd.set("type", f.type);
  fd.set("scope", f.scope);
  fd.set("projectId", f.scope === "PROJECT" ? f.projectId : "");
  fd.set("category", f.category.trim() || "Geral");
  fd.set("unit", f.type === "BOOLEAN" ? "" : (f.unit.trim() || "unidades"));
  fd.set("targetValue", f.type === "BOOLEAN" ? "1" : String(Math.max(1, Number(f.targetValue) || 1)));
  fd.set("currentValue", f.type === "BOOLEAN" ? f.currentValue : String(Math.max(0, Number(f.currentValue) || 0)));
  fd.set("startDate", f.startDate);
  fd.set("dueDate", f.dueDate);
  return fd;
}

function formFromGoal(g: GoalItem): FormState {
  return {
    title: g.title, description: g.description ?? "", type: g.type, scope: g.scope,
    projectId: g.projectId ?? "", category: g.category || "Geral", unit: g.unit || "páginas",
    targetValue: String(g.targetValue), currentValue: String(g.currentValue),
    startDate: toDateInput(g.startDate), dueDate: toDateInput(g.dueDate),
  };
}

function GoalForm({
  form, setForm, projects, categories, onSubmit, submitLabel, pending,
}: {
  form: FormState; setForm: (f: FormState) => void; projects: ProjectOpt[]; categories: string[];
  onSubmit: () => void; submitLabel: string; pending: boolean;
}) {
  const isBool = form.type === "BOOLEAN";
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1.5 sm:col-span-2">
          <span className="text-sm font-medium">Título *</span>
          <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex: Ler 12 livros" maxLength={200} />
        </label>
        <label className="space-y-1.5 sm:col-span-2">
          <span className="text-sm font-medium">Descrição</span>
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Por que essa meta importa? (opcional)"
            maxLength={5000}
            rows={2}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-medium">Tipo</span>
          <select value={form.type} onChange={(e) => {
            const type = e.target.value as FormState["type"];
            setForm({ ...form, type, targetValue: type === "BOOLEAN" ? "1" : form.targetValue === "1" ? "100" : form.targetValue, currentValue: type === "BOOLEAN" ? (Number(form.currentValue) >= 1 ? "1" : "0") : form.currentValue, unit: type === "BOOLEAN" ? "" : (form.unit || "unidades") });
          }} className="h-9 w-full rounded-md border bg-background px-3 text-sm">
            <option value="PAGES">Numérica (progresso)</option>
            <option value="BOOLEAN">Sim/Não</option>
          </select>
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-medium">Categoria</span>
          <Input list="goal-categories" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Ex: Estudos, Saúde" maxLength={60} />
          <datalist id="goal-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-medium">Escopo</span>
          <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value as FormState["scope"], projectId: e.target.value === "PERSONAL" ? "" : form.projectId })} className="h-9 w-full rounded-md border bg-background px-3 text-sm">
            <option value="PERSONAL">Pessoal</option>
            <option value="PROJECT">Projeto</option>
          </select>
        </label>
        {form.scope === "PROJECT" && (
          <label className="space-y-1.5">
            <span className="text-sm font-medium">Projeto</span>
            <select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })} className="h-9 w-full rounded-md border bg-background px-3 text-sm">
              <option value="">Selecione...</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        )}
        {!isBool && (
          <>
            <label className="space-y-1.5">
              <span className="text-sm font-medium">Objetivo *</span>
              <Input type="number" min={1} value={form.targetValue} onChange={(e) => setForm({ ...form, targetValue: e.target.value })} />
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium">Unidade</span>
              <Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="páginas, horas..." maxLength={20} />
            </label>
            <label className="space-y-1.5">
              <span className="text-sm font-medium">Progresso atual</span>
              <Input type="number" min={0} value={form.currentValue} onChange={(e) => setForm({ ...form, currentValue: e.target.value })} />
            </label>
          </>
        )}
        {isBool && (
          <label className="space-y-1.5">
            <span className="text-sm font-medium">Status inicial</span>
            <select value={form.currentValue} onChange={(e) => setForm({ ...form, currentValue: e.target.value })} className="h-9 w-full rounded-md border bg-background px-3 text-sm">
              <option value="0">Pendente</option>
              <option value="1">Concluída</option>
            </select>
          </label>
        )}
        <label className="space-y-1.5">
          <span className="text-sm font-medium">Início</span>
          <Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-medium">Prazo</span>
          <Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
        </label>
      </div>
      <DialogFooter>
        <Button type="button" onClick={onSubmit} disabled={pending || !form.title.trim()}>
          {pending ? "Salvando..." : submitLabel}
        </Button>
      </DialogFooter>
    </div>
  );
}

function QuickProgress({ goal }: { goal: GoalItem }) {
  const [value, setValue] = useState(String(goal.currentValue));
  const [pending, start] = useTransition();
  const isBool = goal.type === "BOOLEAN";
  const done = goal.status === "COMPLETED";

  const submit = (next: number, note?: string) => {
    const fd = new FormData();
    fd.set("goalId", goal.id);
    fd.set("value", String(next));
    if (note) fd.set("note", note);
    start(async () => {
      try {
        await updateGoalProgressAction(fd);
        toast.success(next >= goal.targetValue ? "Meta concluída! 🎉" : "Progresso atualizado");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Não foi possível atualizar");
      }
    });
  };

  if (isBool) {
    if (done) return <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Objetivo alcançado.</p>;
    return (
      <Button size="sm" className="h-8" disabled={pending} onClick={() => submit(1)}>
        <CheckCircle2 className="size-4" /> {pending ? "Salvando..." : "Marcar como concluída"}
      </Button>
    );
  }

  if (done) return <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Objetivo alcançado.</p>;

  return (
    <div className="flex items-center gap-2">
      <Input
        type="number"
        min={0}
        max={goal.targetValue}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="h-8 w-24"
        aria-label="Progresso atual"
      />
      <Button
        size="sm"
        variant="secondary"
        className="h-8"
        disabled={pending}
        onClick={() => submit(Math.max(0, Math.min(goal.targetValue, Number(value) || 0)))}
      >
        {pending ? "Salvando..." : "Atualizar"}
      </Button>
      <span className="text-xs text-muted-foreground">de {goal.targetValue} {goal.unit}</span>
    </div>
  );
}

function GoalCard({
  goal, onEdit, onDelete,
}: {
  goal: GoalItem; onEdit: (g: GoalItem) => void; onDelete: (g: GoalItem) => void;
}) {
  const p = progressOf(goal);
  const s = statusOf(goal);
  const remaining = Math.max(0, goal.targetValue - goal.currentValue);
  const last = goal.history[0];

  return (
    <Card className="group relative overflow-hidden border-border/60 transition-shadow hover:shadow-md">
      <div className={`absolute inset-x-0 top-0 h-0.5 ${s === "COMPLETED" ? "bg-emerald-500" : s === "OVERDUE" ? "bg-rose-500" : "bg-primary/60"}`} />
      <CardContent className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate font-semibold leading-tight">{goal.title}</h3>
              <StatusBadge g={goal} />
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1"><Flag className="size-3" />{goal.category}</span>
              <span className="inline-flex items-center gap-1">
                {goal.scope === "PROJECT" ? <><Folder className="size-3" />{goal.projectName ?? "Projeto"}</> : <><Target className="size-3" />Pessoal</>}
              </span>
              {goal.dueDate && (
                <span className={`inline-flex items-center gap-1 ${s === "OVERDUE" ? "text-rose-600 dark:text-rose-400" : ""}`}>
                  <Calendar className="size-3" />{formatDate(goal.dueDate)}
                </span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
            <Button variant="ghost" size="icon-sm" onClick={() => onEdit(goal)} aria-label="Editar meta">
              <Pencil className="size-4" />
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={() => onDelete(goal)} aria-label="Excluir meta" className="text-muted-foreground hover:text-destructive">
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>

        {goal.description && <p className="text-sm text-muted-foreground line-clamp-2">{goal.description}</p>}

        <div className="space-y-2">
          {goal.type === "PAGES" ? (
            <>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">{goal.currentValue} / {goal.targetValue} {goal.unit}</span>
                <span className="font-medium">{p}%</span>
              </div>
              <ProgressBar value={p} completed={s === "COMPLETED"} overdue={s === "OVERDUE"} />
              <p className="text-[11px] text-muted-foreground">
                {s === "COMPLETED" ? "Concluída" : `Faltam ${remaining} ${goal.unit} para atingir o objetivo`}
              </p>
            </>
          ) : (
            <div className="flex items-center gap-2 text-sm">
              <span className={`inline-flex size-5 items-center justify-center rounded-full ${s === "COMPLETED" ? "bg-emerald-500/15 text-emerald-600" : "bg-muted text-muted-foreground"}`}>
                {s === "COMPLETED" ? <CheckCircle2 className="size-3.5" /> : <Clock className="size-3.5" />}
              </span>
              <span className="text-muted-foreground">{s === "COMPLETED" ? "Objetivo concluído" : "Ainda pendente"}</span>
            </div>
          )}
        </div>

        <QuickProgress goal={goal} />

        {last && (
          <p className="text-[11px] text-muted-foreground">
            Última atualização: {last.fromValue} → {last.toValue}{last.note ? ` · ${last.note}` : ""} · {formatDate(last.createdAt)}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function GoalsClient({
  goals, projects, categories,
}: {
  goals: GoalItem[]; projects: ProjectOpt[]; categories: string[];
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "COMPLETED" | "OVERDUE">("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<GoalItem | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [pending, start] = useTransition();
  const [deleteTarget, setDeleteTarget] = useState<GoalItem | null>(null);

  const stats = useMemo(() => {
    const total = goals.length;
    const completed = goals.filter((g) => g.status === "COMPLETED").length;
    const inProgress = goals.filter((g) => statusOf(g) === "ACTIVE").length;
    const overdue = goals.filter((g) => statusOf(g) === "OVERDUE").length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, inProgress, overdue, percent };
  }, [goals]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return goals.filter((g) => {
      const s = statusOf(g);
      if (statusFilter !== "ALL" && s !== statusFilter) return false;
      if (categoryFilter !== "ALL" && g.category !== categoryFilter) return false;
      if (q) {
        const hay = `${g.title} ${g.description ?? ""} ${g.category} ${g.projectName ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      const rank = (g: GoalItem) => { const s = statusOf(g); return s === "OVERDUE" ? 0 : s === "ACTIVE" ? 1 : 2; };
      const r = rank(a) - rank(b);
      if (r !== 0) return r;
      const ad = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
      const bd = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
      return ad - bd;
    });
  }, [goals, query, statusFilter, categoryFilter]);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setOpen(true); };
  const openEdit = (g: GoalItem) => { setEditing(g); setForm(formFromGoal(g)); setOpen(true); };

  const onSubmit = () => {
    if (!form.title.trim()) { toast.error("Informe o título da meta"); return; }
    if (form.scope === "PROJECT" && !form.projectId) { toast.error("Selecione um projeto"); return; }
    const fd = buildFormData(form);
    start(async () => {
      try {
        if (editing) {
          await updateGoalAction(editing.id, fd);
          toast.success("Meta atualizada");
        } else {
          await createGoalAction(fd);
          toast.success("Meta criada");
        }
        setOpen(false);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Não foi possível salvar a meta");
      }
    });
  };

  const onDelete = () => {
    if (!deleteTarget) return;
    start(async () => {
      try {
        await deleteGoalAction(deleteTarget.id);
        toast.success("Meta excluída");
        setDeleteTarget(null);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Não foi possível excluir");
      }
    });
  };

  const cats = useMemo(() => ["ALL", ...Array.from(new Set([...categories, ...goals.map((g) => g.category)])).filter(Boolean).sort((a, b) => a.localeCompare(b))], [categories, goals]);

  return (
    <div className="space-y-6" suppressHydrationWarning>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-border/60"><CardContent className="p-4">
          <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Total de metas</span><Target className="size-4 text-primary" /></div>
          <p className="mt-2 text-2xl font-semibold">{stats.total}</p>
        </CardContent></Card>
        <Card className="border-border/60"><CardContent className="p-4">
          <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Concluídas</span><CheckCircle2 className="size-4 text-emerald-500" /></div>
          <p className="mt-2 text-2xl font-semibold text-emerald-600 dark:text-emerald-400">{stats.completed}</p>
        </CardContent></Card>
        <Card className="border-border/60"><CardContent className="p-4">
          <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Em andamento</span><Clock className="size-4 text-amber-500" /></div>
          <p className="mt-2 text-2xl font-semibold text-amber-600 dark:text-amber-400">{stats.inProgress}</p>
          {stats.overdue > 0 && <p className="text-[11px] text-rose-600 dark:text-rose-400">{stats.overdue} atrasada{stats.overdue > 1 ? "s" : ""}</p>}
        </CardContent></Card>
        <Card className="border-border/60"><CardContent className="p-4">
          <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Conclusão geral</span><TrendingUp className="size-4 text-primary" /></div>
          <p className="mt-2 text-2xl font-semibold">{stats.percent}%</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${stats.percent}%` }} /></div>
        </CardContent></Card>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-card/50 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar metas..." className="pl-9" aria-label="Buscar metas" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 text-xs text-muted-foreground"><SlidersHorizontal className="size-3.5" />Filtros</div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} className="h-9 rounded-md border bg-background px-3 text-sm" aria-label="Filtrar por status">
            <option value="ALL">Todos status</option>
            <option value="ACTIVE">Em andamento</option>
            <option value="OVERDUE">Atrasadas</option>
            <option value="COMPLETED">Concluídas</option>
          </select>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="h-9 rounded-md border bg-background px-3 text-sm" aria-label="Filtrar por categoria">
            {cats.map((c) => <option key={c} value={c}>{c === "ALL" ? "Todas categorias" : c}</option>)}
          </select>
          <Button onClick={openCreate} className="sm:ml-auto"><Plus className="size-4" />Nova meta</Button>
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((g) => <GoalCard key={g.id} goal={g} onEdit={openEdit} onDelete={setDeleteTarget} />)}
        </div>
      ) : goals.length === 0 ? (
        <Card className="border-dashed border-border/70">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <div className="mb-4 rounded-full bg-primary/10 p-3 text-primary"><Target className="size-6" /></div>
            <h3 className="text-base font-semibold">Nenhuma meta ainda</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">Crie sua primeira meta para acompanhar seu progresso com clareza e consistência.</p>
            <Button onClick={openCreate} className="mt-5"><Plus className="size-4" />Criar primeira meta</Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-dashed border-border/70">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-3 rounded-full bg-muted p-3 text-muted-foreground"><Search className="size-5" /></div>
            <h3 className="text-base font-medium">Nenhuma meta encontrada</h3>
            <p className="mt-1 text-sm text-muted-foreground">Ajuste os filtros ou a busca para ver outros resultados.</p>
          </CardContent>
        </Card>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar meta" : "Nova meta"}</DialogTitle>
            <DialogDescription>{editing ? "Atualize os detalhes e mantenha seu objetivo alinhado." : "Defina um objetivo claro. Você pode ajustar os detalhes depois."}</DialogDescription>
          </DialogHeader>
          <GoalForm form={form} setForm={setForm} projects={projects} categories={cats.filter((c) => c !== "ALL")} onSubmit={onSubmit} submitLabel={editing ? "Salvar alterações" : "Criar meta"} pending={pending} />
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir meta?</DialogTitle>
            <DialogDescription>
              {deleteTarget ? <>A meta <span className="font-medium text-foreground">&ldquo;{deleteTarget.title}&rdquo;</span> e seu histórico serão removidos. Esta ação não pode ser desfeita.</> : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={pending}>Cancelar</Button>
            <Button variant="destructive" onClick={onDelete} disabled={pending}>{pending ? "Excluindo..." : "Excluir"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
