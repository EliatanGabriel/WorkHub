import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { QaPlanForm } from "@/components/qa/qa-plan-form";
import { createQaPlanAction } from "@/modules/qa/actions";
import { listProjects } from "@/modules/projects/service";

export default async function NewQaPlanPage() {
  const projects = await listProjects();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Novo plano de teste</h1></div>
      <Card><CardHeader><CardTitle>Dados do plano</CardTitle></CardHeader><CardContent><QaPlanForm action={createQaPlanAction} projects={projects.map((p) => ({ id: p.id, name: p.name }))} submitLabel="Criar plano" /></CardContent></Card>
    </div>
  );
}
