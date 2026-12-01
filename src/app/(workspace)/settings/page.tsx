import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ProfileForm } from "@/components/settings/profile-form";
import { PreferencesForm } from "@/components/settings/preferences-form";
import { SystemForm } from "@/components/settings/system-form";
import { AutomationsPanel } from "@/components/settings/automations-panel";
import { runAutomationAction, toggleAutomationAction } from "@/modules/automations/actions";
import { listAutomationRuns, listAutomations } from "@/modules/automations/service";
import { savePreferencesAction, saveProfileAction, saveSystemAction, saveRetentionPolicyAction, runBackupAction } from "@/modules/settings/actions";
import { getSettings } from "@/modules/settings/service";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { ThemeCustomizer } from "@/components/theme-customizer";
import { getDashboardSettings, saveDashboardWidgetsAction } from "@/modules/dashboard/actions";
import { dashboardWidgetKeys } from "@/lib/validations/workhub2";

const exports = [
  ["Visão geral", "/api/reports/export?report=overview"],
  ["Projetos", "/api/reports/export?report=projects"],
  ["Demandas", "/api/reports/export?report=demands"],
  ["QA", "/api/reports/export?report=qa"],
  ["Produtividade", "/api/reports/export?report=productivity"],
] as const;

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const [{ error, saved }, values, automationRows, runRows, dashboardSettings] = await Promise.all([
    searchParams,
    getSettings(),
    listAutomations(),
    listAutomationRuns({ limit: 20 }),
    getDashboardSettings(),
  ]);
  const automations = automationRows.map((automation) => ({
    id: automation.id,
    key: automation.key,
    name: automation.name,
    type: automation.type,
    trigger: automation.trigger,
    enabled: automation.enabled,
    intervalMinutes: automation.intervalMinutes,
    lastRun: automation.lastRunAt ? new Date(automation.lastRunAt).toLocaleString("pt-BR") : null,
    lastStatus: automation.lastStatus,
  }));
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
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Configurações</h1>
        <p className="text-sm text-muted-foreground">Preferências, exportações e parâmetros com persistência real.</p>
      </div>
      <TutorialHint
        id="settings"
        title="Como usar Configurações"
        steps={[
          { title: "Backup", description: "Execute 'npm run db:backup' no terminal para criar um backup completo do banco e anexos." },
          { title: "Retenção", description: "Configure a política de retenção para excluir backups antigos automaticamente (dry-run por segurança)." },
          { title: "Exportações", description: "Exporte dados em CSV ou preferências em JSON usando os links disponíveis." },
        ]}
      />
      {error ? <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p> : null}
      {saved ? <p role="status" className="rounded-md border border-primary/40 bg-primary/5 px-3 py-2 text-sm">{saved}</p> : null}

      <Card>
        <CardHeader>
          <CardTitle>Perfil e preferências de tema</CardTitle>
          <CardDescription>Perfil exibido no cabeçalho e tema aplicado ao WorkHub.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-4">
            <h2 className="text-sm font-semibold">Perfil</h2>
            <ProfileForm action={saveProfileAction} values={values.profile} />
          </div>
          <div className="space-y-4">
            <h2 className="text-sm font-semibold">Preferências</h2>
            <PreferencesForm action={savePreferencesAction} values={values.preferences} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Configurações de backup/exportação</CardTitle>
          <CardDescription>Exportações de dados em CSV, preferências em JSON e comandos de backup completo.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <h2 className="text-sm font-semibold">Exportar dados</h2>
            <div className="flex flex-wrap gap-2">
              {exports.map(([label, href]) => (
                <Link key={href} href={href} className="rounded-md border px-3 py-2 text-sm hover:bg-accent">{label} (CSV)</Link>
              ))}
              <Link href="/api/settings/export" className="rounded-md border px-3 py-2 text-sm hover:bg-accent">Preferências (JSON)</Link>
            </div>
          </div>
          <div className="space-y-2">
            <h2 className="text-sm font-semibold">Backup completo</h2>
            <p className="text-sm text-muted-foreground">O snapshot do banco e dos anexos permanece via CLI para não expor dados sensíveis na interface.</p>
            <pre className="overflow-x-auto rounded-md border bg-muted p-3 text-xs"><code>npm run db:backup -- backups --origin=local</code></pre>
            <p className="text-sm text-muted-foreground">Planejamento de restauração: <code>npm run db:restore -- backups/&lt;backup&gt; --dry-run</code></p>
          </div>
          <div className="space-y-2 border-t pt-4">
            <h2 className="text-sm font-semibold">Backup via Cron (API)</h2>
            <p className="text-sm text-muted-foreground">Execute um backup sob demanda usando o endpoint de cron. O resultado aparece no histórico abaixo.</p>
            <form action={runBackupAction} className="flex gap-2">
              <Button type="submit" size="sm" variant="outline">Executar backup agora</Button>
            </form>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Política de retenção</CardTitle>
          <CardDescription>Configura automatica a exclusão de backups antigos. Usa modo simulação (dry-run) por segurança.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form action={saveRetentionPolicyAction} className="space-y-4">
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={values.retentionPolicy?.enabled} name="enabled" disabled />
                <span className="text-muted-foreground">Ativar política de retenção automática</span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-sm font-medium">Período de retenção (dias)</label>
                <input
                  type="number"
                  name="retentionDays"
                  min="1"
                  max="365"
                  defaultValue={values.retentionPolicy?.retentionDays ?? 30}
                  className="mt-1 block w-full rounded-md border input-bordered"
                />
              </div>
              <div>
                <label className="block text-sm font-medium">Mínimo de backups</label>
                <input
                  type="number"
                  name="minBackups"
                  min="1"
                  defaultValue={values.retentionPolicy?.minBackups ?? 1}
                  className="mt-1 block w-full rounded-md border input-bordered"
                />
              </div>
            </div>

            <Button type="submit" size="sm" className="w-full">
              Salvar política de retenção
            </Button>

            <p className="text-xs text-muted-foreground mt-2">
              Modo simulação: nenhuma exclusão ocorre sem confirmação explícita. Use o modo de teste primeiro.
            </p>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Widgets do dashboard</CardTitle>
          <CardDescription>Escolha os painéis exibidos na página inicial.</CardDescription>
        </CardHeader>
        <CardContent><form action={saveDashboardWidgetsAction} className="space-y-2">
          <div className="flex flex-wrap gap-4">{dashboardWidgetKeys.map((key) => <label key={key} className="flex items-center gap-2 text-sm"><input type="checkbox" name="widgets" value={key} defaultChecked={dashboardSettings.widgets.includes(key)} />{({ metrics: "Indicadores", priorityChart: "Gráfico de prioridades", qaChart: "Resultados QA", activity: "Atividades recentes", events: "Próximos compromissos" } as Record<string, string>)[key]}</label>)}</div>
          <Button type="submit" size="sm">Salvar widgets</Button>
        </form></CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tema personalizado</CardTitle>
          <CardDescription>Escolha uma paleta de cores para personalizar a aparência do WorkHub.</CardDescription>
        </CardHeader>
        <CardContent>
          <ThemeCustomizer />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Parâmetros do sistema</CardTitle>
          <CardDescription>Padrões aplicados nas telas de tarefas e calendário.</CardDescription>
        </CardHeader>
        <CardContent>
          <SystemForm action={saveSystemAction} values={values.system} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Automações</CardTitle>
          <CardDescription>Execução manual e histórico das rotinas locais do WorkHub.</CardDescription>
        </CardHeader>
        <CardContent>
          <AutomationsPanel
            automations={automations}
            runs={runs}
            runAction={runAutomationAction}
            toggleAction={toggleAutomationAction}
          />
        </CardContent>
      </Card>
    </div>
  );
}
