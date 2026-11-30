import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { QaExecutionForm } from "@/components/qa/qa-execution-form";
import { getQaCaseById } from "@/modules/qa/service";
import { createQaExecutionAction } from "@/modules/qa/actions";
import { toDateTimeInputValue } from "@/lib/dates";

export default async function ExecuteQaCasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getQaCaseById(id);
  if (!data) notFound();
  const action = createQaExecutionAction.bind(null, id);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Executar {data.case.code}</h1><p className="text-sm text-muted-foreground">{data.case.title}</p></div>
      <Card><CardHeader><CardTitle>Registro de execução</CardTitle></CardHeader><CardContent><QaExecutionForm action={action} defaultExecutedAt={toDateTimeInputValue(new Date())} /></CardContent></Card>
    </div>
  );
}
