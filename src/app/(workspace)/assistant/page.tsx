import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Info, Search, Sparkles, Target, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { answerAssistantQuestion, getAssistantSnapshot, type AssistantInsight } from "@/modules/assistant/service";
import { fmtMinutes } from "@/components/time/format";

const TONE_STYLES: Record<AssistantInsight["tone"], { border: string; icon: typeof Info; tint: string }> = {
  info: { border: "border-primary/30", icon: Info, tint: "text-primary" },
  warning: { border: "border-amber-500/30", icon: AlertTriangle, tint: "text-amber-600 dark:text-amber-400" },
  danger: { border: "border-destructive/30", icon: AlertTriangle, tint: "text-destructive" },
  success: { border: "border-emerald-500/30", icon: CheckCircle2, tint: "text-emerald-600 dark:text-emerald-400" },
};

const QUICK_QUESTIONS = [
  "O que está atrasado?",
  "Como estão os bugs e o QA?",
  "Quantas ideias estão pendentes?",
  "Como está meu tempo esta semana?",
  "Quais demandas estão paradas?",
];

export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const question = (q ?? "").trim();
  const [snapshot, answer] = await Promise.all([
    getAssistantSnapshot(),
    question ? answerAssistantQuestion(question) : Promise.resolve(null),
  ]);

  return (
    <div className="space-y-5">
      <TutorialHint
        id="assistant"
        title="Como usar o Assistente"
        steps={[
          { title: "Pergunte", description: "Faça perguntas sobre prazos, bugs, ideias, metas e produtividade." },
          { title: "Insights", description: "O assistente destaca riscos e próximos passos a partir dos seus dados reais." },
          { title: "Aja", description: "Use os atalhos para abrir o módulo relacionado e resolver o item." },
        ]}
      />

      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Sparkles className="size-5" /></span>
          <h1 className="text-2xl font-semibold tracking-tight">Assistente</h1>
        </div>
        <p className="text-sm text-muted-foreground">Resumos e insights gerados a partir dos dados do seu WorkHub.</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Pergunte ao Assistente</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <form method="get" className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input name="q" defaultValue={question} placeholder="Ex.: o que está atrasado? Como estão os bugs?" className="h-9 pl-8" aria-label="Pergunta para o assistente" />
            </div>
            <Button type="submit" size="sm">Perguntar</Button>
          </form>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_QUESTIONS.map((prompt) => (
              <Button key={prompt} variant="outline" size="sm" render={<Link href={`/assistant?q=${encodeURIComponent(prompt)}`} />}>{prompt}</Button>
            ))}
          </div>
          {answer && (
            <div className="rounded-lg border border-primary/25 bg-primary/5 p-4" role="status" aria-live="polite">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Resposta</p>
              <p className="mt-1 text-sm leading-relaxed">{answer.answer}</p>
              {answer.links.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {answer.links.map((link) => (
                    <Button key={link.href} variant="secondary" size="sm" render={<Link href={link.href} />}>{link.label}<ArrowRight className="size-3.5" /></Button>
                  ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Indicadores do assistente">
        <Card><CardContent className="p-4"><p className="text-2xl font-semibold tabular-nums">{snapshot.overdueTasks}</p><p className="mt-1 text-xs text-muted-foreground">Tarefas atrasadas</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-2xl font-semibold tabular-nums">{snapshot.openBugs}</p><p className="mt-1 text-xs text-muted-foreground">Bugs abertos</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-2xl font-semibold tabular-nums">{snapshot.pendingIdeas}</p><p className="mt-1 text-xs text-muted-foreground">Ideias pendentes</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-2xl font-semibold tabular-nums">{fmtMinutes(snapshot.minutesToday)}</p><p className="mt-1 text-xs text-muted-foreground">Tempo hoje</p></CardContent></Card>
      </section>

      <section className="grid gap-4 md:grid-cols-2" aria-label="Insights">
        {snapshot.insights.map((insight) => {
          const tone = TONE_STYLES[insight.tone];
          const Icon = tone.icon;
          return (
            <Card key={insight.id} className={tone.border}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base"><Icon className={`size-4 ${tone.tint}`} aria-hidden="true" />{insight.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">{insight.description}</p>
                <Button variant="outline" size="sm" render={<Link href={insight.href} />}>{insight.action}<ArrowRight className="size-3.5" /></Button>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Target className="size-4" /> Visão geral</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div><p className="text-muted-foreground">Projetos ativos</p><p className="text-lg font-semibold">{snapshot.activeProjects}</p></div>
          <div><p className="text-muted-foreground">Metas ativas</p><p className="text-lg font-semibold">{snapshot.activeGoals}</p></div>
          <div><p className="text-muted-foreground">Tempo na semana</p><p className="text-lg font-semibold flex items-center gap-1"><Timer className="size-4" />{fmtMinutes(snapshot.minutesWeek)}</p></div>
          <div><p className="text-muted-foreground">Aprovação QA</p><p className="text-lg font-semibold">{snapshot.approvalRate}% <Badge variant="outline">{snapshot.qaExecutions} execuções</Badge></p></div>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Insights calculados localmente a partir do banco de dados em {snapshot.generatedAt.toLocaleString("pt-BR")}. Nenhum dado é enviado para serviços externos.
      </p>
    </div>
  );
}
