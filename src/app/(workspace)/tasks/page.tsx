import Link from "next/link";
import { Plus, Archive, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listTasks } from "@/modules/tasks/service";
import { listDemands } from "@/modules/demands/service";
import { listMilestones } from "@/modules/projects/service";
import { listUsers } from "@/modules/users/service";
import { getSettings } from "@/modules/settings/service";
import { ensureDefaultCategories, listCategories } from "@/modules/categories/service";
import { deleteTaskAction, setTaskStatusAction } from "@/modules/tasks/actions";
import { archiveCategoryAction, createCategoryAction, updateCategoryAction } from "@/modules/categories/actions";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { formatDate } from "@/lib/dates";
import { generateOccurrencesAction } from "@/modules/recurrence/actions";

function isOverdue(due: Date | null, status: string) { if (!due) return false; const t = new Date(); t.setHours(0,0,0,0); return due.getTime() < t.getTime() && status !== "CONCLUIDA" && status !== "CANCELADA"; }

export default async function TasksPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await ensureDefaultCategories();
  const sp = await searchParams;
  const settings = await getSettings();
  const [rows, categories, users, milestones, demands, parentTasks] = await Promise.all([
    listTasks({ status: sp.status, priority: sp.priority, type: sp.type, categoryId: sp.categoryId, projectId: sp.projectId, demandId: sp.demandId, milestoneId: sp.milestoneId, assigneeId: sp.assigneeId, parentTaskId: sp.parentTaskId, q: sp.q, view: sp.view as any, sort: (sp.sort as any) || settings.system.defaultTaskSort }), // eslint-disable-line @typescript-eslint/no-explicit-any
    listCategories({ includeArchived: true }),
    listUsers(),
    listMilestones(),
    listDemands(),
    listTasks({ parentTaskId: "__root__", sort: "created_desc" }),
  ]);
  const views = [["all","Todas"],["today","Hoje"],["upcoming","Próximas"],["overdue","Atrasadas"],["completed","Concluídas"]] as const;
  return (
    <div className="space-y-6">
      <TutorialHint
        id="tasks"
        title="Como usar Tarefas"
        steps={[
          { title: "Criar tarefa", description: "Clique em 'Nova tarefa', defina título, prioridade, categoria e prazo." },
          { title: "Organizar", description: "Use categorias, prioridades e status para organizar suas tarefas." },
          { title: "Recorrências", description: "Clique em 'Gerar recorrências' para criar tarefas recorrentes automaticamente." },
        ]}
      />
      <div className="flex items-center justify-between gap-4"><div><h1 className="text-2xl font-semibold tracking-tight">Tarefas</h1><p className="text-sm text-muted-foreground">Organização pessoal e profissional com persistência real.</p></div><Button render={<Link href="/tasks/new" />}><Plus className="size-4" />Nova tarefa</Button></div>

      <div className="flex flex-wrap items-center gap-2">{views.map(([v,l]) => <Button key={v} variant={(sp.view ?? "all")===v?"default":"outline"} size="sm" render={<Link href={`/tasks?view=${v}`} />}>{l}</Button>)}<form action={generateOccurrencesAction}><Button type="submit" size="sm" variant="secondary">Gerar recorrências</Button></form></div>

      <Card><CardContent className="pt-6"><form className="flex flex-wrap gap-3 items-end">
        <Input name="q" placeholder="Buscar título/descrição" defaultValue={sp.q ?? ""} className="w-56" />
        <select name="categoryId" defaultValue={sp.categoryId ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Categoria</option>{categories.filter(c=>!c.archivedAt).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select name="type" defaultValue={sp.type ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Tipo</option><option value="PROFISSIONAL">Profissional</option><option value="PESSOAL">Pessoal</option><option value="ACADEMICO">Acadêmico</option><option value="OUTRO">Outro</option></select>
        <select name="priority" defaultValue={sp.priority ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Prioridade</option><option value="BAIXA">Baixa</option><option value="MEDIA">Média</option><option value="ALTA">Alta</option><option value="CRITICA">Crítica</option></select>
        <select name="status" defaultValue={sp.status ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Status</option><option value="A_FAZER">A fazer</option><option value="EM_ANDAMENTO">Em andamento</option><option value="CONCLUIDA">Concluída</option><option value="CANCELADA">Cancelada</option></select>
        <select name="assigneeId" defaultValue={sp.assigneeId ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Responsável</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
        <select name="milestoneId" defaultValue={sp.milestoneId ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Milestone</option>{milestones.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
        <select name="demandId" defaultValue={sp.demandId ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Demanda</option>{demands.map(({ demand }) => <option key={demand.id} value={demand.id}>{demand.title}</option>)}</select>
        <select name="parentTaskId" defaultValue={sp.parentTaskId ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Tarefa pai</option><option value="__root__">Somente raiz</option>{parentTasks.map(({ task }) => <option key={task.id} value={task.id}>{task.title}</option>)}</select>
        <select name="sort" defaultValue={sp.sort ?? settings.system.defaultTaskSort} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="due_asc">Prazo ↑</option><option value="due_desc">Prazo ↓</option><option value="priority_desc">Prioridade</option><option value="created_desc">Criação</option></select>
        <Button type="submit" variant="secondary">Filtrar</Button>
      </form></CardContent></Card>

      <Card><CardHeader><CardTitle>Lista</CardTitle></CardHeader><CardContent><div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Título</TableHead><TableHead>Categoria</TableHead><TableHead>Projeto</TableHead><TableHead>Responsável</TableHead><TableHead>Milestone</TableHead><TableHead>Demanda</TableHead><TableHead>Prioridade</TableHead><TableHead>Status</TableHead><TableHead>Prazo</TableHead><TableHead>Ações</TableHead></TableRow></TableHeader><TableBody>
        {rows.map(({ task, project, category, assignee, milestone, demand }) => { const overdue = isOverdue(task.dueDate, task.status); const done = setTaskStatusAction.bind(null, task.id, "CONCLUIDA"); const del = deleteTaskAction.bind(null, task.id); return (
          <TableRow key={task.id} className={overdue?"bg-destructive/5":""}>
            <TableCell className="font-medium"><Link href={`/tasks/${task.id}`} className="hover:underline">{task.title}</Link>{overdue && <Badge variant="destructive" className="ml-2">Atrasada</Badge>}</TableCell>
            <TableCell>{category?.name ?? "—"}</TableCell><TableCell>{project?.name ?? "—"}</TableCell><TableCell>{assignee?.name ?? "—"}</TableCell><TableCell>{milestone?.name ?? "—"}</TableCell><TableCell>{demand?.title ?? "—"}</TableCell><TableCell>{task.priority}</TableCell><TableCell>{task.status}</TableCell><TableCell>{formatDate(task.dueDate)}{task.dueTime ? ` ${task.dueTime}` : ""}</TableCell>
            <TableCell><div className="flex gap-1"><form action={done}><Button type="submit" size="sm" variant="secondary">Concluir</Button></form><form action={del}><Button type="submit" size="sm" variant="ghost"><Trash2 className="size-4" /></Button></form></div></TableCell>
          </TableRow>
        ); })}
        {rows.length === 0 && <TableRow><TableCell colSpan={10} className="text-muted-foreground">Nenhuma tarefa encontrada.</TableCell></TableRow>}
      </TableBody></Table></div></CardContent></Card>

      <Card><CardHeader><CardTitle>Categorias</CardTitle></CardHeader><CardContent className="space-y-3">
        <form action={createCategoryAction} className="grid gap-2 md:grid-cols-[1fr_1fr_140px_auto]"><Input name="name" data-testid="category-name" placeholder="Nome" required /><Input name="description" placeholder="Descrição" /><Input name="color" type="color" defaultValue="#64748b" /><Button type="submit" data-testid="category-submit">Criar</Button></form>
        {categories.map((c) => { const upd = updateCategoryAction.bind(null, c.id); const arch = archiveCategoryAction.bind(null, c.id); return (
          <form key={c.id} action={upd} className="grid gap-2 md:grid-cols-[1fr_1fr_140px_auto_auto] items-center border rounded-md p-2">
            <Input name="name" defaultValue={c.name} /><Input name="description" defaultValue={c.description ?? ""} /><Input name="color" type="color" defaultValue={c.color} />
            <Button type="submit" size="sm" variant="secondary"><Pencil className="size-4" />Salvar</Button>
            <Button formAction={arch} type="submit" size="sm" variant="ghost" disabled={!!c.archivedAt}><Archive className="size-4" />{c.archivedAt ? "Arquivada" : "Arquivar"}</Button>
          </form>
        ); })}
      </CardContent></Card>
    </div>
  );
}
