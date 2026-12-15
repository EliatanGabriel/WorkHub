import { Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AutomationsPanel } from "@/components/settings/automations-panel";
import { runAutomationAction, toggleAutomationAction } from "@/modules/automations/actions";
import { describeAutomation, getAutomationSettings, listAutomationRuns, listAutomations } from "@/modules/automations/service";

export default async function AutomationsPage() {
  const [rows, runRows, settings] = await Promise.all([
    listAutomations(),
    listAutomationRuns({ limit: 100 }),
    getAutomationSettings(),
  ]);

  const automations = rows.map((automation) => {
    const described = describeAutomation(automation);
    return {
      id: automation.id,
      key: automation.key,
      name: automation.name,
      type: automation.type,
      trigger: described.triggerLabel,
      enabled: automation.enabled,
      intervalMinutes: automation.intervalMinutes,
      lastRun: automation.lastRunAt ? new Date(automation.lastRunAt).toLocaleString("pt-BR") : null,
      lastStatus: automation.lastStatus,
      details: [
        `Condições: ${described.conditions.join("; ")}`,
        `Ações: ${described.actions.join("; ")}`,
      ],
    };
  });
  const runs = runRows.map(({ run, automationName }) => ({
    id: run.id,
    automationName,
    trigger: run.trigger,
    status: run.status,
    startedAt: new Date(run.startedAt).toLocaleString("pt-BR"),
    itemsAffected: run.itemsAffected,
    summary: JSON.stringify(run.summary ?? {}),
    error: run.error,
  }));
  const failures = runs.filter((r) => r.status === "FALHA");

  return (
    <div className="space-y-5">
      <header>
        <div className="flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Zap className="size-5" /></span>
          <h1 className="text-2xl font-semibold tracking-tight">Central de automações</h1>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">Regras executáveis, condições, ações, estado e histórico — o mesmo mecanismo usado em Configurações.</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge variant="outline">{settings.enabledByDefault ? "Agendamento por padrão: ligado" : "Agendamento por padrão: desligado"}</Badge>
          <Badge variant="outline">{settings.canRunInServerlessCron ? "Cron serverless: permitido" : "Cron serverless: bloqueado"}</Badge>
          <Badge variant="outline">{automations.filter((a) => a.enabled).length} ativa(s)</Badge>
          {failures.length ? <Badge variant="destructive">{failures.length} falha(s) no histórico</Badge> : null}
        </div>
      </header>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Regras e histórico</CardTitle></CardHeader>
        <CardContent>
          <AutomationsPanel automations={automations} runs={runs} runAction={runAutomationAction} toggleAction={toggleAutomationAction} />
        </CardContent>
      </Card>
    </div>
  );
}
