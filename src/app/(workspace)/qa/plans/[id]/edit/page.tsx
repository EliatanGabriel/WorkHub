import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { QaPlanForm } from "@/components/qa/qa-plan-form";
import { getQaPlanById } from "@/modules/qa/service";
import { updateQaPlanAction } from "@/modules/qa/actions";
import { listProjects } from "@/modules/projects/service";

export default async function EditQaPlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [data, projects] = await Promise.all([getQaPlanById(id), listProjects()]);
  if (!data) notFound();
  const action = updateQaPlanAction.bind(null, id);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Editar plano</h1></div>
      <Card><CardHeader><CardTitle>{data.plan.name}</CardTitle></CardHeader><CardContent><QaPlanForm action={action} projects={projects.map((p) => ({ id: p.id, name: p.name }))} defaultValues={data.plan} submitLabel="Salvar" /></CardContent></Card>
    </div>
  );
}
