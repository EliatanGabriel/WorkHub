import { and, desc, eq, gte, inArray, lt, lte, ne } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { db } from "@/lib/db/client";
import { growthJournal, growthProjects, personalTasks, tasks } from "@/lib/db/schema";
import { listCalendarEvents } from "@/modules/calendar/service";
import { listGrowthGoals } from "@/modules/growth/service";
import { createWeeklyReviewAction } from "@/modules/growth/weekly-review-actions";
import { addDaysKey, todayKey } from "@/modules/personal/service";
import { startOfWeekKey } from "@/lib/calendar-time";

type WeeklyReviewPayload = {
  kind?: string; weekStart?: string; weekEnd?: string; wins?: string; challenges?: string; learnings?: string; improvements?: string; observations?: string; nextWeekPriorities?: string;
};

function parseReview(content: string): WeeklyReviewPayload { try { return JSON.parse(content) as WeeklyReviewPayload; } catch { return { observations: content }; } }
function renderLines(value?: string) { return value ? value.split("\n").filter(Boolean) : []; }

export default async function WeeklyReviewPage({ searchParams }: { searchParams?: Promise<{ weekStart?: string }> }) {
  const sp = (await searchParams) ?? {};
  const key = todayKey();
  const weekStart = sp.weekStart ?? startOfWeekKey(key, "monday");
  const weekEnd = addDaysKey(weekStart, 6);
  const from = new Date(`${weekStart}T00:00:00`); const to = new Date(`${weekEnd}T23:59:59.999`);

  const [history, events, personalDone, workDone, personalOverdue, workOverdue, goals, projects] = await Promise.all([
    db.select().from(growthJournal).where(eq(growthJournal.category, "Revisão semanal")).orderBy(desc(growthJournal.createdAt)).limit(20),
    listCalendarEvents({ from, to }).catch(() => []),
    db.select({ id: personalTasks.id }).from(personalTasks).where(and(eq(personalTasks.status, "DONE"), gte(personalTasks.completedAt, from), lte(personalTasks.completedAt, to))).limit(100),
    db.select({ id: tasks.id }).from(tasks).where(and(eq(tasks.status, "CONCLUIDA"), gte(tasks.completedAt, from), lte(tasks.completedAt, to))).limit(100),
    db.select({ id: personalTasks.id }).from(personalTasks).where(and(inArray(personalTasks.status, ["TODO", "IN_PROGRESS"]), lt(personalTasks.dueDate, key))).limit(50),
    db.select({ id: tasks.id }).from(tasks).where(and(ne(tasks.status, "CONCLUIDA"), ne(tasks.status, "CANCELADA"), lt(tasks.dueDate, new Date()))).limit(50),
    listGrowthGoals().catch(() => []),
    db.select().from(growthProjects).where(inArray(growthProjects.status, ["ACTIVE", "PAUSED"])).orderBy(desc(growthProjects.updatedAt)).limit(20),
  ]);
  const activeGoals = goals.filter((g) => g.status === "ACTIVE");
  const goalAdvances = activeGoals.filter((g) => g.currentValue > 0).slice(0, 8);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-semibold">Revisão semanal</h1><p className="text-sm text-muted-foreground">Revise dados reais, registre aprendizados e defina prioridades. Semana: {weekStart} a {weekEnd}.</p></div><form className="flex items-end gap-2"><label className="space-y-1 text-sm"><span>Semana</span><Input name="weekStart" type="date" defaultValue={weekStart} /></label><Button type="submit" variant="outline">Ver semana</Button></form></header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Tarefas concluídas na semana</p><p className="mt-2 text-2xl font-semibold">{personalDone.length + workDone.length}</p><p className="text-xs text-muted-foreground">pessoal + trabalho</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Tarefas atrasadas abertas</p><p className="mt-2 text-2xl font-semibold">{personalOverdue.length + workOverdue.length}</p><p className="text-xs text-muted-foreground">requerem reorganização</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Compromissos da semana</p><p className="mt-2 text-2xl font-semibold">{events.length}</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Metas ativas / em evolução</p><p className="mt-2 text-2xl font-semibold">{activeGoals.length} / {goalAdvances.length}</p></div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">Projetos em andamento</h2><div className="mt-3 space-y-2">{projects.slice(0, 8).map((p) => <div key={p.id} className="flex justify-between border-b py-1 text-sm last:border-0"><span>{p.name}</span><span className="text-muted-foreground">{p.progress}%</span></div>)}{!projects.length && <p className="text-sm text-muted-foreground">Nenhum projeto ativo.</p>}</div></section>
        <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">Metas e avanços</h2><div className="mt-3 space-y-2">{goalAdvances.map((g) => <div key={g.id} className="flex justify-between border-b py-1 text-sm last:border-0"><span>{g.title}</span><span className="text-muted-foreground">{g.progress}%</span></div>)}{!goalAdvances.length && <p className="text-sm text-muted-foreground">Nenhum avanço registrado nas metas ativas.</p>}</div></section>
      </div>

      <section className="rounded-xl border bg-card p-4"><form action={createWeeklyReviewAction} className="space-y-3">
        <input type="hidden" name="weekStart" value={weekStart} />
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-sm"><span>Pontos positivos / conquistas</span><Textarea name="wins" rows={4} maxLength={5000} placeholder="O que correu bem? O que foi concluído?" /></label>
          <label className="space-y-1 text-sm"><span>Dificuldades encontradas</span><Textarea name="challenges" rows={4} maxLength={5000} placeholder="O que atrapalhou? O que pode ser evitado?" /></label>
          <label className="space-y-1 text-sm"><span>Aprendizados</span><Textarea name="learnings" rows={4} maxLength={5000} /></label>
          <label className="space-y-1 text-sm"><span>Melhorias para a próxima semana</span><Textarea name="improvements" rows={4} maxLength={5000} /></label>
          <label className="space-y-1 text-sm md:col-span-2"><span>Observações pessoais</span><Textarea name="observations" rows={3} maxLength={5000} /></label>
          <label className="space-y-1 text-sm md:col-span-2"><span>Prioridades da próxima semana</span><Textarea name="nextWeekPriorities" rows={4} maxLength={5000} placeholder="Uma por linha. Estas não são criadas como tarefas automaticamente." /></label>
        </div>
        <Button type="submit">Salvar revisão semanal</Button>
      </form></section>

      <section className="space-y-3"><h2 className="text-lg font-semibold">Histórico de revisões</h2>{history.map((entry) => { const payload = parseReview(entry.content); return <article key={entry.id} className="rounded-xl border bg-card p-4"><div className="flex justify-between gap-2"><h3 className="font-medium">{entry.title}</h3><span className="text-xs text-muted-foreground">{entry.date}</span></div>{renderLines(payload.wins).length > 0 && <p className="mt-2 text-sm"><strong>Conquistas:</strong> {payload.wins}</p>}<p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{payload.nextWeekPriorities || payload.observations || payload.challenges || "Revisão registrada."}</p></article>; })}{!history.length && <p className="text-sm text-muted-foreground">Nenhuma revisão salva ainda.</p>}</section>
    </div>
  );
}
