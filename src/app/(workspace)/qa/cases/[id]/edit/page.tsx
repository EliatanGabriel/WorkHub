import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { QaCaseForm } from "@/components/qa/qa-case-form";
import { getQaCaseById, listQaPlans } from "@/modules/qa/service";
import { updateQaCaseAction } from "@/modules/qa/actions";
import { listProjects } from "@/modules/projects/service";
import { db } from "@/lib/db/client";
import { qaSuites } from "@/lib/db/schema";

export default async function EditQaCasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [data, projects, plans, suites] = await Promise.all([getQaCaseById(id), listProjects(), listQaPlans(), db.select().from(qaSuites)]);
  if (!data) notFound();
  const action = updateQaCaseAction.bind(null, id);
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Editar caso</h1><p className="text-sm text-muted-foreground">Ajuste os passos e o resultado esperado.</p></div>
      <Card><CardHeader><CardTitle>{data.case.code}</CardTitle><CardDescription>Descreva os passos na ordem de execução.</CardDescription></CardHeader><CardContent>
        <QaCaseForm action={action} projects={projects.map((p) => ({ id: p.id, name: p.name }))} plans={plans.map(({ plan }) => ({ id: plan.id, name: plan.name, projectId: plan.projectId }))} suites={suites.map((s) => ({ id: s.id, name: s.name, planId: s.planId }))} defaultValues={data.case} submitLabel="Salvar" />
      </CardContent></Card>
    </div>
  );
}
