import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { listProjects } from "@/modules/projects/service";
import { listGoals, getGoalHistory } from "@/modules/goals/service";
import { createGoalAction, deleteGoalAction, updateGoalAction, updateGoalProgressAction } from "@/modules/goals/actions";
import { formatDate } from "@/lib/dates";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";

export default async function GoalsPage() {
  const [goals, projects] = await Promise.all([listGoals(), listProjects()]);
  const histories = await Promise.all(goals.map(({ goal }) => getGoalHistory(goal.id)));
  return (
    <div className="space-y-6">
      <TutorialHint
        id="goals"
        title="Como usar Metas"
        steps={[
          { title: "Criar meta", description: "Defina título, escopo (pessoal ou projeto), valor alvo, unidade e prazo." },
          { title: "Acompanhar progresso", description: "Atualize o progresso da meta conforme avança. O histórico registra cada atualização." },
          { title: "Gerenciar", description: "Exclua metas concluídas ou que não são mais relevantes." },
        ]}
      />
      <div><h1 className="text-2xl font-semibold tracking-tight">Metas</h1><p className="text-sm text-muted-foreground">Acompanhe objetivos pessoais e de projeto com progresso e histórico.</p></div>

      <Card><CardHeader><CardTitle>Nova meta</CardTitle></CardHeader><CardContent><form action={createGoalAction} className="grid gap-2 md:grid-cols-6">
        <Input name="title" placeholder="Título da meta" required className="md:col-span-2" />
        <select name="scope" aria-label="Escopo" className="h-9 rounded-md border bg-background px-3 text-sm"><option value="PERSONAL">Pessoal</option><option value="PROJECT">Projeto</option></select>
        <select name="projectId" aria-label="Projeto" className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Sem projeto</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <Input name="targetValue" type="number" min={1} defaultValue={100} aria-label="Valor alvo" />
        <Input name="unit" defaultValue="%" aria-label="Unidade" />
        <Input name="description" placeholder="Descrição" className="md:col-span-4" />
        <Input name="dueDate" type="date" aria-label="Prazo" />
        <Button type="submit" className="md:col-span-1">Criar meta</Button>
      </form></CardContent></Card>

      <div className="grid gap-4 lg:grid-cols-2">{goals.map(({ goal, project }, index) => {
        const progress = goal.targetValue > 0 ? Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100)) : 0;
        const update = updateGoalAction.bind(null, goal.id);
        return <Card key={goal.id}><CardHeader><CardTitle className="flex flex-wrap items-center gap-2"><span>{goal.title}</span><Badge variant={goal.status === "COMPLETED" ? "default" : goal.status === "ARCHIVED" ? "outline" : "secondary"}>{goal.status}</Badge><Badge variant="outline">{goal.scope}</Badge></CardTitle><p className="text-xs text-muted-foreground">{project?.name ?? "Pessoal"} · Prazo: {formatDate(goal.dueDate)}</p></CardHeader>
          <CardContent className="space-y-3">
            {goal.description && <p className="text-sm text-muted-foreground">{goal.description}</p>}
            <div><div className="mb-1 flex justify-between text-xs"><span>{goal.currentValue} / {goal.targetValue} {goal.unit}</span><span>{progress}%</span></div><div className="h-2 overflow-hidden rounded bg-muted"><div className="h-full bg-primary" style={{ width: `${progress}%` }} /></div></div>
            <form action={updateGoalProgressAction} className="flex gap-2"><input type="hidden" name="goalId" value={goal.id} /><Input name="value" type="number" min={0} defaultValue={goal.currentValue} aria-label="Valor atual" /><Input name="note" placeholder="Nota" /><Button type="submit" size="sm">Atualizar</Button></form>
            {histories[index].length > 0 && <p className="text-xs text-muted-foreground">Última atualização: {histories[index][0].fromValue} → {histories[index][0].toValue} · {formatDate(histories[index][0].createdAt)}</p>}
            <form action={update} className="grid grid-cols-2 gap-2"><Input name="title" defaultValue={goal.title} aria-label="Título" /><Input name="targetValue" type="number" defaultValue={goal.targetValue} aria-label="Meta" /><Input name="unit" defaultValue={goal.unit} aria-label="Unidade" /><Input name="dueDate" type="date" defaultValue={goal.dueDate ? new Date(goal.dueDate).toISOString().slice(0, 10) : ""} aria-label="Prazo" /><Button type="submit" size="sm" variant="secondary">Salvar</Button><Button type="submit" formAction={deleteGoalAction.bind(null, goal.id)} size="sm" variant="destructive">Excluir</Button></form>
          </CardContent></Card>;
      })}</div>
      {goals.length === 0 && <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Nenhuma meta cadastrada.</CardContent></Card>}
    </div>
  );
}
