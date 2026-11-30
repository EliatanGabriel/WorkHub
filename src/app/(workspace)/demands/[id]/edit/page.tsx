import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DemandForm } from "@/components/demands/demand-form";
import { getDemandById } from "@/modules/demands/service";
import { updateDemandAction } from "@/modules/demands/actions";
import { listMilestones, listProjects } from "@/modules/projects/service";
import { listUsers } from "@/modules/users/service";

export default async function EditDemandPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [data, projects, users, milestones] = await Promise.all([getDemandById(id), listProjects(), listUsers(), listMilestones()]);
  if (!data) notFound();
  const action = updateDemandAction.bind(null, data.demand.id);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Editar demanda</h1><p className="text-sm text-muted-foreground">{data.demand.title}</p></div>
      <Card><CardHeader><CardTitle>Dados da demanda</CardTitle><CardDescription>Ajuste descrição, classificação e critérios de aceite.</CardDescription></CardHeader><CardContent><DemandForm action={action} initial={data.demand} projects={projects.map((p) => ({ id: p.id, name: p.name }))} users={users} milestones={milestones} submitLabel="Salvar alterações" /></CardContent></Card>
    </div>
  );
}
