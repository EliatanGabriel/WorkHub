import { desc } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FocusTimer } from "@/components/growth/focus-timer";
import { db } from "@/lib/db/client";
import { growthStudySessions, growthSubjects } from "@/lib/db/schema";
import { createGrowthSubjectAction } from "@/modules/growth/actions";
import { todayKey } from "@/modules/personal/service";

export default async function FocusPage() {
  const [subjects, sessionRows] = await Promise.all([
    db.select({ id: growthSubjects.id, name: growthSubjects.name }).from(growthSubjects).orderBy(growthSubjects.name),
    db.select().from(growthStudySessions).orderBy(desc(growthStudySessions.createdAt)).limit(120),
  ]);
  const subjectNames = new Map(subjects.map((s) => [s.id, s.name]));
  const focusSessions = sessionRows.filter((s) => s.notes?.startsWith("[Foco]"));
  const recentFocus = focusSessions.slice(0, 12);
  const totalMinutes = focusSessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const today = todayKey();
  const minutesToday = focusSessions.filter((s) => s.date === today).reduce((sum, s) => sum + s.durationMinutes, 0);

  return (
    <div className="space-y-6">
      <header><h1 className="text-2xl font-semibold">Modo Foco</h1><p className="text-sm text-muted-foreground">Sessões reais, Pomodoro, intervalos, registro de tempo e histórico em Desenvolvimento pessoal.</p></header>

      {!subjects.length && (
        <details className="rounded-xl border bg-card p-4"><summary className="cursor-pointer text-sm font-medium">Criar disciplina/tema para registrar foco</summary><form action={createGrowthSubjectAction} className="mt-3 flex gap-2"><Input name="name" required placeholder="Ex.: Estudos, projeto pessoal, leitura" /><Button type="submit">Criar</Button></form></details>
      )}

      <FocusTimer subjects={subjects} />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Sessões registradas</p><p className="mt-2 text-2xl font-semibold">{focusSessions.length}</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Tempo de foco total (recentes)</p><p className="mt-2 text-2xl font-semibold">{Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Foco hoje</p><p className="mt-2 text-2xl font-semibold">{Math.floor(minutesToday / 60)}h {minutesToday % 60}m</p></div>
      </div>

      <section className="rounded-xl border bg-card p-4"><h2 className="font-semibold">Histórico recente</h2><div className="mt-3 space-y-2">{recentFocus.map((s) => <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2 text-sm last:border-0"><div><p className="font-medium">{(s.notes ?? "[Foco] Sessão").replace(/^\[Foco\]\s*/, "")}</p><p className="text-xs text-muted-foreground">{s.date} · {subjectNames.get(s.subjectId) ?? "Disciplina"}</p></div><span className="text-xs text-muted-foreground">{s.durationMinutes} min</span></div>)}{!recentFocus.length && <p className="text-sm text-muted-foreground">Nenhuma sessão de foco ainda.</p>}</div></section>
    </div>
  );
}
