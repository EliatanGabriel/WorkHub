import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DemandForm } from "@/components/demands/demand-form";
import { createDemandAction } from "@/modules/demands/actions";
import { listMilestones, listProjects } from "@/modules/projects/service";
import { listUsers } from "@/modules/users/service";

export default async function NewDemandPage() {
  const [projects, users, milestones] = await Promise.all([listProjects(), listUsers(), listMilestones()]);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Nova demanda</h1><p className="text-sm text-muted-foreground">Registre bug, melhoria, implementação ou tarefa.</p></div>
      <Card><CardHeader><CardTitle>Dados da demanda</CardTitle><CardDescription>Descreva o problema ou a entrega. Critérios claros ajudam na validação.</CardDescription></CardHeader><CardContent><DemandForm action={createDemandAction} projects={projects.map((p) => ({ id: p.id, name: p.name }))} users={users} milestones={milestones} submitLabel="Criar demanda" /></CardContent></Card>
    </div>
  );
}
