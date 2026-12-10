"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ListChecks,
  Minus,
  MoreHorizontal,
  Pencil,
  Search,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  createPersonalCategoryAction,
  createPersonalSubtaskAction,
  createPersonalTaskAction,
  deletePersonalSubtaskAction,
  deletePersonalTaskAction,
  reorderPersonalTaskAction,
  togglePersonalSubtaskAction,
  togglePersonalTaskAction,
  updatePersonalTaskAction,
} from "@/modules/personal/actions";
import type { PersonalTaskView } from "@/modules/personal/service";

type Category = { id: string; name: string; color: string };
type View = "ALL" | "TODAY" | "UPCOMING" | "OVERDUE" | "DONE";
type Priority = PersonalTaskView["priority"];
type Status = PersonalTaskView["status"];
type Recurrence = PersonalTaskView["recurrence"];

const PRIORITY_LABELS: Record<Priority, string> = { LOW: "Baixa", MEDIUM: "Média", HIGH: "Alta", CRITICAL: "Crítica" };
const PRIORITY_RANK: Record<Priority, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
const STATUS_LABELS: Record<Status, string> = { TODO: "A fazer", IN_PROGRESS: "Em andamento", DONE: "Concluída", CANCELED: "Cancelada" };
const REPEAT_LABELS: Record<Recurrence, string> = { NONE: "Não repete", DAILY: "Diariamente", WEEKLY: "Semanalmente", MONTHLY: "Mensalmente", YEARLY: "Anualmente" };
const VIEWS: { id: View; label: string }[] = [
  { id: "ALL", label: "Todas" },
  { id: "TODAY", label: "Hoje" },
  { id: "UPCOMING", label: "Próximas" },
  { id: "OVERDUE", label: "Atrasadas" },
  { id: "DONE", label: "Concluídas" },
];

function todayKey(date = new Date()) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function pending(task: PersonalTaskView) {
  return task.status !== "DONE" && task.status !== "CANCELED";
}

function isOverdue(task: PersonalTaskView, key = todayKey()) {
  return pending(task) && Boolean(task.dueDate && task.dueDate < key);
}

function inView(task: PersonalTaskView, view: View, key = todayKey()) {
  if (view === "ALL") return true;
  if (view === "DONE") return task.status === "DONE";
  if (view === "OVERDUE") return isOverdue(task, key);
  if (view === "TODAY") {
    const doneToday = task.status === "DONE" && task.completedAt ? todayKey(new Date(task.completedAt)) === key : false;
    return (pending(task) && Boolean(task.dueDate && task.dueDate === key)) || doneToday;
  }
  if (view === "UPCOMING") return pending(task) && (!task.dueDate || task.dueDate > key);
  return true;
}

function sectionFor(task: PersonalTaskView, key: string): "today" | "upcoming" | "overdue" | "done" | "canceled" | "other" {
  if (task.status === "DONE") return "done";
  if (task.status === "CANCELED") return "canceled";
  if (!pending(task)) return "other";
  if (isOverdue(task, key)) return "overdue";
  if (task.dueDate === key) return "today";
  return "upcoming";
}

function selectClass() {
  return "h-9 w-full rounded-md border bg-background px-3 text-sm";
}

function PriorityIcon({ priority, className = "size-3.5" }: { priority: Priority; className?: string }) {
  if (priority === "CRITICAL") return <AlertTriangle className={className} aria-hidden={true} />;
  if (priority === "HIGH") return <ArrowUp className={className} aria-hidden={true} />;
  if (priority === "MEDIUM") return <Minus className={className} aria-hidden={true} />;
  return <ArrowDown className={className} aria-hidden={true} />;
}

function SummaryItem({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border bg-card px-3 py-2.5">
      <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function FieldLabel({ children }: { children: ReactNode }) {
  return <span className="text-xs font-medium text-muted-foreground">{children}</span>;
}

function TaskFields({
  task,
  categories,
  idPrefix,
  children,
}: {
  task?: PersonalTaskView;
  categories: Category[];
  idPrefix: string;
  children?: ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1.5 sm:col-span-2">
          <FieldLabel>Título</FieldLabel>
          <Input name="title" required maxLength={240} defaultValue={task?.title ?? ""} placeholder="O que precisa ser feito?" autoFocus={idPrefix === "create"} />
        </label>

        <label className="space-y-1.5 sm:col-span-2">
          <FieldLabel>Descrição</FieldLabel>
          <Textarea name="description" defaultValue={task?.description ?? ""} rows={3} maxLength={5000} placeholder="Detalhes da tarefa..." />
        </label>

        <label className="space-y-1.5">
          <FieldLabel>Categoria</FieldLabel>
          <select name="categoryId" defaultValue={task?.categoryId ?? ""} className={selectClass()}>
            <option value="">Sem categoria</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>

        <label className="space-y-1.5">
          <FieldLabel>Prioridade</FieldLabel>
          <select name="priority" defaultValue={task?.priority ?? "MEDIUM"} className={selectClass()}>
            <option value="LOW">Baixa</option>
            <option value="MEDIUM">Média</option>
            <option value="HIGH">Alta</option>
            <option value="CRITICAL">Crítica</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <FieldLabel>Data de vencimento</FieldLabel>
          <Input name="dueDate" type="date" defaultValue={task?.dueDate ?? ""} />
        </label>

        <label className="space-y-1.5">
          <FieldLabel>Horário</FieldLabel>
          <Input name="dueTime" type="time" defaultValue={task?.dueTime ?? ""} />
        </label>
      </div>

      <details className="group rounded-lg border bg-muted/20 px-3 py-2">
        <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium [&::-webkit-details-marker]:hidden">
          Mais opções
          <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden={true} />
        </summary>
        <div className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-2">
          <label className="space-y-1.5 sm:col-span-2">
            <FieldLabel>Observações</FieldLabel>
            <Textarea name="notes" defaultValue={task?.notes ?? ""} rows={3} maxLength={5000} placeholder="Observações adicionais..." />
          </label>

          <label className="space-y-1.5">
            <FieldLabel>Repetição</FieldLabel>
            <select name="recurrence" defaultValue={task?.recurrence ?? "NONE"} className={selectClass()}>
              <option value="NONE">Não repete</option>
              <option value="DAILY">Diariamente</option>
              <option value="WEEKLY">Semanalmente</option>
              <option value="MONTHLY">Mensalmente</option>
              <option value="YEARLY">Anualmente</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <FieldLabel>Status</FieldLabel>
            <select name="status" defaultValue={task?.status ?? "TODO"} className={selectClass()}>
              <option value="TODO">A fazer</option>
              <option value="IN_PROGRESS">Em andamento</option>
              <option value="DONE">Concluída</option>
              <option value="CANCELED">Cancelada</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <FieldLabel>Criado em</FieldLabel>
            <Input readOnly value={task ? new Date(task.createdAt).toLocaleString("pt-BR") : "Ao salvar"} />
          </label>

          <div className="sm:col-span-2">{children}</div>
        </div>
      </details>
    </div>
  );
}

function TaskCard({
  task,
  categories,
  position,
  total,
}: {
  task: PersonalTaskView;
  categories: Category[];
  position: number;
  total: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const doneSubtasks = task.subtasks.filter((subtask) => subtask.done).length;
  const done = task.status === "DONE";
  const canceled = task.status === "CANCELED";
  const overdue = isOverdue(task);
  const categoryColor = task.categoryColor ?? "#64748b";
  const dueLabel = task.dueDate ? `${task.dueDate}${task.dueTime ? ` · ${task.dueTime}` : ""}` : null;

  async function handleUpdate(formData: FormData) {
    await updatePersonalTaskAction(task.id, formData);
    setEditing(false);
  }

  return (
    <article className={`rounded-lg border bg-card px-3 py-2.5 transition-colors hover:border-border ${done || canceled ? "opacity-65" : ""}`}>
      <div className="flex items-center gap-3">
        <input
          type="checkbox"
          checked={done}
          onChange={() => void togglePersonalTaskAction(task.id)}
          className="size-4 shrink-0 accent-primary"
          aria-label={done ? `Reabrir ${task.title}` : `Concluir ${task.title}`}
        />

        <button type="button" onClick={() => setExpanded((value) => !value)} className="min-w-0 flex-1 text-left" aria-expanded={expanded}>
          <span className="flex items-center gap-2">
            <span className={`truncate text-sm font-medium ${done ? "line-through text-muted-foreground" : canceled ? "text-muted-foreground" : ""}`}>{task.title}</span>
            {task.recurrence !== "NONE" && <span title={REPEAT_LABELS[task.recurrence]} className="shrink-0 text-[10px] text-muted-foreground">↻</span>}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1" style={{ color: categoryColor }}>
              <Tag className="size-3" aria-hidden={true} />
              {task.categoryName ?? "Sem categoria"}
            </span>
            {dueLabel ? (
              <span className={`inline-flex items-center gap-1 ${overdue ? "text-destructive" : ""}`}>
                <CalendarDays className="size-3" aria-hidden={true} />
                {dueLabel}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="size-3" aria-hidden={true} />
                Sem vencimento
              </span>
            )}
            {task.subtasks.length > 0 && <span>{doneSubtasks}/{task.subtasks.length} subtarefas</span>}
            {!done && !canceled && <span>{STATUS_LABELS[task.status]}</span>}
          </span>
        </button>

        <span className="shrink-0 items-center gap-1 text-[11px] text-muted-foreground inline-flex">
          <PriorityIcon priority={task.priority} />
          {PRIORITY_LABELS[task.priority]}
        </span>

        <button type="button" onClick={() => setExpanded((value) => !value)} className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted" aria-label={expanded ? "Recolher" : "Expandir"}>
          {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
        </button>

        <details className="group relative shrink-0">
          <summary className="cursor-pointer list-none rounded-md p-1.5 text-muted-foreground hover:bg-muted [&::-webkit-details-marker]:hidden" aria-label="Ações da tarefa">
            <MoreHorizontal className="size-4" aria-hidden={true} />
          </summary>
          <div className="absolute right-0 z-20 mt-1 w-44 space-y-1 rounded-lg border bg-popover p-1.5 shadow-lg">
            <button type="button" className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted" onClick={() => { setExpanded(true); setEditing((value) => !value); }}>
              <Pencil className="size-3.5" /> Editar
            </button>
            <form action={reorderPersonalTaskAction.bind(null, task.id, "up")}>
              <Button type="submit" variant="ghost" size="sm" className="w-full justify-start" disabled={position === 0}><ArrowUp className="size-3.5" /> Mover para cima</Button>
            </form>
            <form action={reorderPersonalTaskAction.bind(null, task.id, "down")}>
              <Button type="submit" variant="ghost" size="sm" className="w-full justify-start" disabled={position === total - 1}><ArrowDown className="size-3.5" /> Mover para baixo</Button>
            </form>
            <form action={deletePersonalTaskAction.bind(null, task.id)}>
              <Button type="submit" variant="ghost" size="sm" className="w-full justify-start text-destructive hover:text-destructive"><Trash2 className="size-3.5" /> Excluir</Button>
            </form>
          </div>
        </details>
      </div>

      {expanded && (
        <div className="mt-3 space-y-4 border-t pt-3">
          {(task.description || task.notes || task.subtasks.length > 0 || !task.dueDate) && (
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              {task.description && <div className="rounded-lg bg-muted/30 p-3 sm:col-span-2"><p className="text-xs font-medium text-muted-foreground">Descrição</p><p className="mt-1 whitespace-pre-wrap leading-6">{task.description}</p></div>}
              {task.notes && <div className="rounded-lg bg-muted/30 p-3 sm:col-span-2"><p className="text-xs font-medium text-muted-foreground">Observações</p><p className="mt-1 whitespace-pre-wrap leading-6 text-muted-foreground">{task.notes}</p></div>}
            </div>
          )}

          <div className="space-y-2">
            <p className="flex items-center justify-between text-sm font-medium"><span>Subtarefas</span><span className="text-xs text-muted-foreground">{doneSubtasks}/{task.subtasks.length}</span></p>
            {task.subtasks.map((subtask) => (
              <div key={subtask.id} className="flex items-center gap-2 rounded-md border bg-muted/30 px-2.5 py-1.5 text-sm">
                <input type="checkbox" checked={subtask.done} onChange={() => void togglePersonalSubtaskAction(subtask.id)} className="size-4 accent-primary" aria-label={subtask.title} />
                <span className={`flex-1 ${subtask.done ? "line-through text-muted-foreground" : ""}`}>{subtask.title}</span>
                <form action={deletePersonalSubtaskAction.bind(null, subtask.id)}>
                  <Button type="submit" variant="ghost" size="sm" aria-label="Excluir subtarefa"><X className="size-3.5" /></Button>
                </form>
              </div>
            ))}
            {!task.subtasks.length && <p className="text-xs text-muted-foreground">Nenhuma subtarefa.</p>}
            <form action={createPersonalSubtaskAction.bind(null, task.id)} className="flex gap-2">
              <Input name="title" placeholder="Nova subtarefa" />
              <Button type="submit" variant="outline" size="sm">+</Button>
            </form>
          </div>

          {editing && (
            <form action={handleUpdate} className="space-y-4 rounded-lg border bg-muted/20 p-3">
              <TaskFields task={task} categories={categories} idPrefix={task.id} />
              <div className="flex gap-2">
                <Button type="submit" size="sm"><CheckCircle2 className="size-4" /> Salvar alterações</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setEditing(false)}>Cancelar</Button>
              </div>
            </form>
          )}
        </div>
      )}
    </article>
  );
}

export function PersonalTasks({ tasks, categories }: { tasks: PersonalTaskView[]; categories: Category[] }) {
  const [createOpen, setCreateOpen] = useState(false);
  const [view, setView] = useState<View>("ALL");
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const key = todayKey();

  useEffect(() => {
    if (!createOpen) return;
    function onKeyDown(event: KeyboardEvent) { if (event.key === "Escape") setCreateOpen(false); }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [createOpen]);

  const sorted = useMemo(
    () => [...tasks].sort((a, b) => a.position - b.position || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [tasks],
  );

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = sorted.filter((task) => {
    if (!inView(task, view, key)) return false;
    if (categoryFilter === "NONE" && task.categoryId) return false;
    if (categoryFilter && categoryFilter !== "NONE" && task.categoryId !== categoryFilter) return false;
    if (priorityFilter && task.priority !== priorityFilter) return false;
    if (!normalizedQuery) return true;
    const haystack = `${task.title} ${task.description ?? ""} ${task.notes ?? ""} ${task.categoryName ?? ""} ${task.subtasks.map((subtask) => subtask.title).join(" ")}`.toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const summary = {
    pending: tasks.filter(pending).length,
    completed: tasks.filter((task) => task.status === "DONE").length,
    overdue: tasks.filter((task) => isOverdue(task, key)).length,
  };

  let groups: { key: string; title: string; items: PersonalTaskView[] }[];
  if (view === "ALL") {
    const sectionOrder = [
      { key: "today", title: "Hoje" },
      { key: "upcoming", title: "Próximas tarefas" },
      { key: "overdue", title: "Atrasadas" },
      { key: "done", title: "Concluídas" },
      { key: "canceled", title: "Canceladas" },
    ] as const;
    groups = sectionOrder
      .map((section) => ({ key: section.key, title: section.title, items: filtered.filter((task) => sectionFor(task, key) === section.key) }))
      .filter((group) => group.items.length > 0);
  } else {
    groups = [{ key: view, title: VIEWS.find((item) => item.id === view)?.label ?? "Tarefas", items: filtered }];
  }

  async function handleCreate(formData: FormData) {
    await createPersonalTaskAction(formData);
    setCreateOpen(false);
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">Minhas tarefas</h1>
          <p className="mt-1 text-sm text-muted-foreground">Organize suas atividades e acompanhe seu progresso.</p>
        </div>
        <Button type="button" onClick={() => setCreateOpen(true)} className="shrink-0">
          + Nova tarefa
        </Button>
      </header>

      <section aria-label="Resumo das atividades" className="grid grid-cols-3 gap-2">
        <SummaryItem label="Tarefas pendentes" value={summary.pending} />
        <SummaryItem label="Tarefas concluídas" value={summary.completed} />
        <SummaryItem label="Tarefas atrasadas" value={summary.overdue} />
      </section>

      <section className="rounded-xl border bg-card p-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative min-w-0 flex-1 lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden={true} />
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Pesquisar tarefas" className="pl-9" aria-label="Pesquisar tarefas" />
          </div>
          <div className="flex flex-wrap gap-1">
            {VIEWS.map((item) => (
              <Button key={item.id} type="button" size="sm" variant={view === item.id ? "default" : "ghost"} onClick={() => setView(item.id)} className="h-8 px-2.5">
                {item.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="mt-3 grid gap-2 border-t pt-3 sm:grid-cols-[1fr_1fr_auto]">
          <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className={selectClass()} aria-label="Filtrar por categoria">
            <option value="">Todas as categorias</option>
            <option value="NONE">Sem categoria</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
          <select value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)} className={selectClass()} aria-label="Filtrar por prioridade">
            <option value="">Todas as prioridades</option>
            {(Object.keys(PRIORITY_LABELS) as Priority[]).sort((a, b) => PRIORITY_RANK[a] - PRIORITY_RANK[b]).map((priority) => <option key={priority} value={priority}>{PRIORITY_LABELS[priority]}</option>)}
          </select>
          {(normalizedQuery || categoryFilter || priorityFilter || view !== "ALL") && (
            <Button type="button" variant="ghost" size="sm" onClick={() => { setQuery(""); setCategoryFilter(""); setPriorityFilter(""); setView("ALL"); }}>Limpar</Button>
          )}
        </div>
      </section>

      <section className="space-y-3" aria-label="Tarefas">
        {!filtered.length ? (
          <div className="rounded-xl border border-dashed px-6 py-10 text-center">
            <ListChecks className="mx-auto size-6 text-muted-foreground" aria-hidden={true} />
            <p className="mt-3 text-sm text-muted-foreground">Nenhuma tarefa encontrada.</p>
            {!tasks.length && <Button type="button" size="sm" className="mt-3" onClick={() => setCreateOpen(true)}>Nova tarefa</Button>}
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.key} className="space-y-1.5">
              {view === "ALL" && <h3 className="px-1 pt-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group.title}</h3>}
              {group.items.map((task) => (
                <TaskCard key={task.id} task={task} categories={categories} position={sorted.findIndex((item) => item.id === task.id)} total={sorted.length} />
              ))}
            </section>
          ))
        )}
      </section>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:p-6" onClick={() => setCreateOpen(false)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-personal-task-title"
            className="w-full max-w-2xl rounded-xl border bg-card p-4 shadow-2xl sm:p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 id="new-personal-task-title" className="text-lg font-semibold">Nova tarefa</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">Registre o essencial e abra “Mais opções” só quando precisar.</p>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setCreateOpen(false)} aria-label="Fechar"><X className="size-4" /></Button>
            </div>

            <form action={handleCreate} className="space-y-4">
              <TaskFields categories={categories} idPrefix="create">
                <label className="space-y-1.5">
                  <FieldLabel>Subtarefas</FieldLabel>
                  <Textarea name="subtasks" rows={3} placeholder="Uma subtarefa por linha" />
                  <span className="block text-[11px] text-muted-foreground">Separe por linhas ou vírgulas.</span>
                </label>
              </TaskFields>
              <div className="flex justify-end gap-2 border-t pt-4">
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button>
                <Button type="submit"><CheckCircle2 className="size-4" /> Criar tarefa</Button>
              </div>
            </form>
          </section>
        </div>
      )}

      <details className="rounded-lg border bg-card px-3 py-2">
        <summary className="cursor-pointer list-none text-sm font-medium [&::-webkit-details-marker]:hidden">Criar categoria</summary>
        <form action={createPersonalCategoryAction} className="mt-3 flex flex-wrap gap-2">
          <Input name="name" required placeholder="Categoria" className="max-w-xs" />
          <input type="color" name="color" defaultValue="#33b679" className="h-9 w-12 rounded-md border bg-background p-1" />
          <Button type="submit" variant="outline" size="sm">Adicionar</Button>
        </form>
      </details>
    </div>
  );
}
