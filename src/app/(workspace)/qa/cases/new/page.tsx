import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { QaCaseForm } from "@/components/qa/qa-case-form";
import { createQaCaseAction } from "@/modules/qa/actions";
import { listProjects } from "@/modules/projects/service";
import { listQaPlans } from "@/modules/qa/service";
import { db } from "@/lib/db/client";
import { qaSuites } from "@/lib/db/schema";

export default async function NewQaCasePage({ searchParams }: { searchParams: Promise<{ projectId?: string; planId?: string }> }) {
  const sp = await searchParams;
  const [projects, plans, suites] = await Promise.all([listProjects(), listQaPlans(), db.select().from(qaSuites)]);
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Novo caso de teste</h1><p className="text-sm text-muted-foreground">Descreva um cenário executável e seus passos.</p></div>
      <Card><CardHeader><CardTitle>Dados do caso</CardTitle><CardDescription>Descreva os passos na ordem de execução.</CardDescription></CardHeader><CardContent>
        <QaCaseForm action={createQaCaseAction} projects={projects.map((p) => ({ id: p.id, name: p.name }))} plans={plans.map(({ plan }) => ({ id: plan.id, name: plan.name, projectId: plan.projectId }))} suites={suites.map((s) => ({ id: s.id, name: s.name, planId: s.planId }))} defaultValues={{ projectId: sp.projectId, planId: sp.planId }} submitLabel="Criar caso" />
      </CardContent></Card>
    </div>
  );
}
