"use client";

import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AutomationActionResult } from "@/modules/automations/types";

export type AutomationPanelItem = {
  id: string;
  key: string;
  name: string;
  type: string;
  trigger: string;
  enabled: boolean;
  intervalMinutes: number;
  lastRun: string | null;
  lastStatus: string | null;
  details?: string[];
};

export type AutomationRunItem = {
  id: string;
  automationName: string | null;
  trigger: string;
  status: string;
  startedAt: string;
  itemsAffected: number;
  summary: string;
  error: string | null;
};

type AutomationsPanelProps = {
  automations: AutomationPanelItem[];
  runs: AutomationRunItem[];
  runAction: (id: string) => Promise<AutomationActionResult>;
  toggleAction: (id: string, enabled: boolean) => Promise<AutomationActionResult>;
};

export function AutomationsPanel({ automations, runs, runAction, toggleAction }: AutomationsPanelProps) {
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  function report(result: AutomationActionResult) {
    setFeedback(`${result.ok ? "Sucesso" : "Falha"}: ${result.message}`);
  }

  function run(id: string) {
    setBusyId(id);
    startTransition(async () => {
      try {
        report(await runAction(id));
      } catch (err) {
        report({ ok: false, runId: "", message: err instanceof Error ? err.message : "Falha ao executar automação" });
      } finally {
        setBusyId(null);
      }
    });
  }

  function toggle(id: string, enabled: boolean) {
    setBusyId(id);
    startTransition(async () => {
      try {
        report(await toggleAction(id, enabled));
      } catch (err) {
        report({ ok: false, runId: "", message: err instanceof Error ? err.message : "Falha ao alterar automação" });
      } finally {
        setBusyId(null);
      }
    });
  }

  return (
    <div className="space-y-6">
      {feedback ? <p role="status" className="rounded-md border px-3 py-2 text-sm">{feedback}</p> : null}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold">Automações</h2>
        <p className="text-sm text-muted-foreground">
          Rotinas locais com execução manual e agendamento opcional via WORKHUB_AUTOMATIONS_ENABLED.
        </p>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Gatilho</TableHead>
              <TableHead>Ativa</TableHead>
              <TableHead>Última execução</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {automations.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-muted-foreground">Nenhuma automação cadastrada.</TableCell>
              </TableRow>
            ) : automations.map((automation) => (
              <TableRow key={automation.id} data-testid={`automation-row-${automation.key}`}>
                <TableCell>
                  <div className="font-medium">{automation.name}</div>
                  <div className="text-xs text-muted-foreground">a cada {automation.intervalMinutes} min</div>
                  {automation.details?.map((line) => (
                    <div key={line} className="max-w-72 text-[11px] text-muted-foreground">{line}</div>
                  ))}
                </TableCell>
                <TableCell>{automation.type}</TableCell>
                <TableCell>{automation.trigger}</TableCell>
                <TableCell>
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={automation.enabled}
                    disabled={pending}
                    aria-label={`Ativar ${automation.name}`}
                    data-testid={`automation-toggle-${automation.key}`}
                    onChange={(event) => toggle(automation.id, event.target.checked)}
                  />
                </TableCell>
                <TableCell>
                  <div>{automation.lastRun ?? "—"}</div>
                  {automation.lastStatus ? <Badge variant={automation.lastStatus === "FALHA" ? "destructive" : "secondary"}>{automation.lastStatus}</Badge> : null}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending || busyId === automation.id}
                    data-testid={`automation-run-${automation.key}`}
                    onClick={() => run(automation.id)}
                  >
                    {busyId === automation.id ? "Executando..." : "Executar agora"}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="space-y-2">
        <h2 className="text-sm font-semibold">Histórico de execuções</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Quando</TableHead>
              <TableHead>Automação</TableHead>
              <TableHead>Gatilho</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Itens</TableHead>
              <TableHead>Resumo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {runs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-muted-foreground">Nenhuma execução registrada.</TableCell>
              </TableRow>
            ) : runs.map((item) => (
              <TableRow key={item.id} data-testid={`automation-run-row-${item.id}`}>
                <TableCell>{item.startedAt}</TableCell>
                <TableCell>{item.automationName ?? "—"}</TableCell>
                <TableCell>{item.trigger}</TableCell>
                <TableCell>
                  <Badge variant={item.status === "FALHA" ? "destructive" : "secondary"}>{item.status}</Badge>
                  {item.error ? <div className="mt-1 max-w-48 truncate text-xs text-destructive" title={item.error}>{item.error}</div> : null}
                </TableCell>
                <TableCell>{item.itemsAffected}</TableCell>
                <TableCell className="max-w-80">
                  <code className="block truncate text-xs" title={item.summary}>{item.summary}</code>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
