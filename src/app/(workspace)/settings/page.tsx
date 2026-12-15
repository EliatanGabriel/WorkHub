import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ProfileForm } from "@/components/settings/profile-form";
import { PreferencesForm } from "@/components/settings/preferences-form";
import { SystemForm } from "@/components/settings/system-form";
import { AutomationsPanel } from "@/components/settings/automations-panel";
import { runAutomationAction, saveAutomationSettingsAction, toggleAutomationAction } from "@/modules/automations/actions";
import { describeAutomation, getAutomationSettings, listAutomationRuns, listAutomations } from "@/modules/automations/service";
import { savePreferencesAction, saveProfileAction, saveSystemAction, saveRetentionPolicyAction, runBackupAction } from "@/modules/settings/actions";
import { getSettings } from "@/modules/settings/service";
import { ThemeCustomizer } from "@/components/theme-customizer";
import { getDashboardSettings, saveDashboardWidgetsAction } from "@/modules/dashboard/actions";
import { dashboardWidgetKeys } from "@/lib/validations/workhub2";
import { isAccessProtectionEnabled } from "@/lib/security/access-cookie";
import { SpaceSettingsForm } from "@/components/spaces/space-settings";
import { getSpacePreferences } from "@/modules/spaces/service";

const exports = [
  ["Visão geral", "/api/reports/export?report=overview"],
  ["Projetos", "/api/reports/export?report=projects"],
  ["Bugs", "/api/reports/export?report=bugs"],
  ["QA", "/api/reports/export?report=qa"],
  ["Produtividade", "/api/reports/export?report=productivity"],
] as const;

const pdfExports = [
  ["Visão geral (PDF)", "/api/export/pdf?type=overview"],
  ["Projetos (PDF)", "/api/export/pdf?type=projects"],
  ["Bugs (PDF)", "/api/export/pdf?type=bugs"],
  ["Produtividade (PDF)", "/api/export/pdf?type=productivity"],
] as const;

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const [{ error, saved }, values, automationRows, runRows, dashboardSettings, automationSettings, spacePreferences] = await Promise.all([
    searchParams,
    getSettings(),
    listAutomations(),
    listAutomationRuns({ limit: 20 }),
    getDashboardSettings(),
    getAutomationSettings(),
    getSpacePreferences("work"),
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
    details: (() => { const d = describeAutomation(automation); return [`Condições: ${d.conditions.join("; ")}`, `Ações: ${d.actions.join("; ")}`]; })(),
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
      {error ? <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p> : null}
      {saved ? <p role="status" className="rounded-md border border-primary/40 bg-primary/5 px-3 py-2 text-sm">{saved}</p> : null}
      <nav aria-label="Seções das configurações" className="flex flex-wrap gap-1.5">
        {[["Perfil e tema", "#perfil"], ["Espaço Trabalho", "#espaco-trabalho"], ["Backup e exportação", "#backup"], ["Acesso", "#acesso"], ["Retenção", "#retencao"], ["Automações", "#automacoes"], ["Sistema", "#sistema"]].map(([label, href]) => (
          <a key={href} href={href} className="rounded-full border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted">{label}</a>
        ))}
      </nav>

      <Card id="perfil">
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

      <Card id="espaco-trabalho">
        <CardHeader>
          <CardTitle>Espaço de Trabalho</CardTitle>
          <CardDescription>Identidade e preferências deste espaço (antes em Configurações do espaço).</CardDescription>
        </CardHeader>
        <CardContent>
          <SpaceSettingsForm spaceId="work" preferences={spacePreferences} />
        </CardContent>
      </Card>

      <Card id="backup">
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
            <div className="flex flex-wrap gap-2 pt-2">
              {pdfExports.map(([label, href]) => (
                <Link key={href} href={href} className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm hover:bg-accent">{label}</Link>
              ))}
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
            <p className="text-sm text-muted-foreground">Execute um backup sob bug usando o endpoint de cron. O resultado aparece no histórico abaixo.</p>
            <form action={runBackupAction} className="flex gap-2">
              <Button type="submit" size="sm" variant="outline">Executar backup agora</Button>
            </form>
          </div>
        </CardContent>
      </Card>

      <Card id="acesso">
        <CardHeader>
          <CardTitle>Acesso e login</CardTitle>
          <CardDescription>Proteção por senha do WorkHub.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>
            {isAccessProtectionEnabled()
              ? "A proteção por senha está ativa. Todas as páginas e APIs exigem o cookie de acesso."
              : "A proteção por senha está desativada. Defina WORKHUB_ACCESS_PASSWORD para exigir login."}
          </p>
          <p className="text-muted-foreground">Usuários cadastrados podem ser usados na atribuição de bugs e tarefas.</p>
          {isAccessProtectionEnabled() && (
            <form action="/api/access/logout" method="post">
              <Button type="submit" size="sm" variant="outline">Sair / bloquear novamente</Button>
            </form>
          )}
        </CardContent>
      </Card>

      <Card id="retencao">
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
          <div className="flex flex-wrap gap-4">{dashboardWidgetKeys.map((key) => <label key={key} className="flex items-center gap-2 text-sm"><input type="checkbox" name="widgets" value={key} defaultChecked={dashboardSettings.widgets.includes(key)} />{({ summary: "Resumo do dia", metrics: "Indicadores (KPIs)", charts: "Análises e gráficos", activity: "Atividades recentes", agenda: "Agenda e prazos" } as Record<string, string>)[key]}</label>)}</div>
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

      <Card id="sistema">
        <CardHeader>
          <CardTitle>Parâmetros do sistema</CardTitle>
          <CardDescription>Padrões aplicados nas telas de tarefas e calendário.</CardDescription>
        </CardHeader>
        <CardContent>
          <SystemForm action={saveSystemAction} values={values.system} />
        </CardContent>
      </Card>

      <Card id="automacoes">
        <CardHeader>
          <CardTitle>Agendamento de automações</CardTitle>
          <CardDescription>Controle se o scheduler em processo e o cron serverless devem executar automações.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form action={saveAutomationSettingsAction} className="space-y-3">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="enabledByDefault" defaultChecked={automationSettings.enabledByDefault} className="mt-0.5 size-4 rounded border-border" />
              <span><span className="font-medium">Habilitar automações agendadas</span><span className="block text-muted-foreground">Ativa o scheduler em processo (quando suportado) e permite execuções agendadas.</span></span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="canRunInServerlessCron" defaultChecked={automationSettings.canRunInServerlessCron} className="mt-0.5 size-4 rounded border-border" />
              <span><span className="font-medium">Executar via cron serverless</span><span className="block text-muted-foreground">O endpoint <code>/api/cron/automations</code> roda diariamente às 07:00 UTC na Vercel (plano Hobby).</span></span>
            </label>
            <Button type="submit" size="sm">Salvar agendamento</Button>
          </form>
          <div className="rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">
            <p>Variável de ambiente <code>WORKHUB_AUTOMATIONS_ENABLED=true</code> também habilita o scheduler.</p>
            <p>Configure <code>CRON_SECRET</code> na Vercel para proteger o endpoint de cron.</p>
          </div>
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
