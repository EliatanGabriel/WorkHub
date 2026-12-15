import { notFound } from "next/navigation";
import { demandHref } from "@/lib/demands";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { QaExecutionForm } from "@/components/qa/qa-execution-form";
import { getQaCaseById, listQaProjectVersions } from "@/modules/qa/service";
import { createQaExecutionAction } from "@/modules/qa/actions";
import { formatDateTime, toDateTimeInputValue } from "@/lib/dates";

const results: Record<string, string> = {
  APROVADO: "Aprovado",
  REPROVADO: "Reprovado",
  BLOQUEADO: "Bloqueado",
  NAO_EXECUTADO: "Não executado",
};

export default async function ExecuteQaCasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getQaCaseById(id);
  if (!data) notFound();
  const versions = await listQaProjectVersions(data.case.projectId);
  const action = createQaExecutionAction.bind(null, id);
  const steps = Array.isArray(data.case.steps)
    ? data.case.steps as { order: number; action: string; expected?: string }[]
    : [];
  const checklist = Array.isArray(data.case.checklist)
    ? data.case.checklist as { title: string; done: boolean }[]
    : [];
  const latest = data.executions[0]?.execution;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Executar {data.case.code}</h1><p className="text-sm text-muted-foreground">{data.case.title}</p></div>
      <Card>
        <CardHeader>
          <CardTitle>Contexto do caso</CardTitle>
          <CardDescription>Use as informações abaixo ao executar os passos.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <p><span className="text-muted-foreground">Projeto: </span>{data.project?.name ?? "—"}</p>
            <p><span className="text-muted-foreground">Plano: </span>{data.plan?.name ?? "—"}</p>
            <p><span className="text-muted-foreground">Suíte: </span>{data.suite?.name ?? "—"}</p>
            <p><span className="text-muted-foreground">Prioridade: </span>{data.case.priority}</p>
            <p><span className="text-muted-foreground">Demanda vinculada: </span>{data.demand ? <a href={demandHref(data.demand)} className="hover:underline">{data.demand.title}</a> : "—"}</p>
            <p><span className="text-muted-foreground">Última versão: </span>{data.executions[0]?.version?.name ?? latest?.testedVersion ?? "—"}</p>
            <p><span className="text-muted-foreground">Último branch: </span>{latest?.gitBranch ?? "—"}</p>
          </div>
          {data.case.acceptanceCriteria ? (
            <div className="rounded-md border bg-muted/30 p-3 text-sm">
              <p className="font-medium">Critérios de aceite</p>
              <p className="whitespace-pre-wrap text-muted-foreground">{data.case.acceptanceCriteria}</p>
            </div>
          ) : null}
          {data.case.preconditions ? (
            <div className="rounded-md border bg-muted/30 p-3 text-sm">
              <p className="font-medium">Pré-condições</p>
              <p className="whitespace-pre-wrap text-muted-foreground">{data.case.preconditions}</p>
            </div>
          ) : null}
          <div className="space-y-2">
            <p className="text-sm font-medium">Passos</p>
            {steps.length ? (
              <ol className="space-y-2">
                {steps.map((step, i) => (
                  <li key={i} className="rounded-md border p-3 text-sm">
                    <p><span className="text-muted-foreground">{i + 1}. </span>{step.action}</p>
                    {step.expected ? <p className="mt-1 text-xs text-muted-foreground">Esperado: {step.expected}</p> : null}
                  </li>
                ))}
              </ol>
            ) : <p className="text-sm text-muted-foreground">Nenhum passo cadastrado.</p>}
          </div>
          {checklist.length ? (
            <div className="space-y-1">
              <p className="text-sm font-medium">Checklist de aceite</p>
              {checklist.map((item, i) => <p key={i} className="text-sm text-muted-foreground">{item.done ? "☑" : "☐"} {item.title}</p>)}
            </div>
          ) : null}
          {data.case.expectedResult ? (
            <div className="rounded-md border bg-muted/30 p-3 text-sm">
              <p className="font-medium">Resultado esperado</p>
              <p className="whitespace-pre-wrap text-muted-foreground">{data.case.expectedResult}</p>
            </div>
          ) : null}
          <p className="text-xs text-muted-foreground">
            {data.executions.length} execução(ões) anterior(es)
            {latest ? ` · Última: ${formatDateTime(latest.executedAt)} · ${results[latest.result] ?? latest.result}` : ""}
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Registro de execução</CardTitle>
          <CardDescription>Preencha o resultado e as evidências desta execução.</CardDescription>
        </CardHeader>
        <CardContent>
          <QaExecutionForm
            action={action}
            defaultExecutedAt={toDateTimeInputValue(new Date())}
            versions={versions.map((v) => ({ id: v.id, name: v.name }))}
            checklist={checklist}
            demandId={data.case.demandId ?? ""}
            defaultValues={{ projectVersionId: latest?.projectVersionId, testedVersion: latest?.testedVersion, gitBranch: latest?.gitBranch, environment: latest?.environment, platform: latest?.platform }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
