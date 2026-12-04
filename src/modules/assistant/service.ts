import { and, eq, gte, inArray, lt, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { demands, goals, projectIdeas, projects, qaExecutions, tasks, timeEntries } from "@/lib/db/schema";
import { fmtMinutes } from "@/components/time/format";

export type AssistantInsight = {
  id: string;
  tone: "info" | "warning" | "success" | "danger";
  title: string;
  description: string;
  href: string;
  action: string;
};

export type AssistantSnapshot = {
  overdueTasks: number;
  todayTasks: number;
  openBugs: number;
  pendingIdeas: number;
  activeProjects: number;
  activeGoals: number;
  minutesToday: number;
  minutesWeek: number;
  approvalRate: number;
  qaExecutions: number;
  staleDemands: number;
  insights: AssistantInsight[];
  generatedAt: Date;
};

function startOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

async function safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    console.warn(`Assistant: failed to fetch ${label}`, error);
    return fallback;
  }
}

export async function getAssistantSnapshot(): Promise<AssistantSnapshot> {
  const now = new Date();
  const today = startOfDay(now);
  const tomorrow = new Date(today.getTime() + 86_400_000);
  const weekAgo = new Date(today.getTime() - 6 * 86_400_000);
  const staleCutoff = new Date(now.getTime() - 14 * 86_400_000);

  const [
    overdueTasks,
    todayTasks,
    openBugs,
    pendingIdeas,
    activeProjects,
    activeGoals,
    minutesToday,
    minutesWeek,
    qaRows,
    staleDemands,
  ] = await Promise.all([
    safe("overdue tasks", async () => {
      const rows = await db.select({ id: tasks.id }).from(tasks).where(and(lt(tasks.dueDate, today), ne(tasks.status, "CONCLUIDA"), ne(tasks.status, "CANCELADA")));
      return rows.length;
    }, 0),
    safe("today tasks", async () => {
      const rows = await db.select({ id: tasks.id }).from(tasks)
        .where(and(gte(tasks.dueDate, today), lt(tasks.dueDate, tomorrow), ne(tasks.status, "CONCLUIDA"), ne(tasks.status, "CANCELADA")));
      return rows.length;
    }, 0),
    safe("open bugs", async () => {
      const rows = await db.select({ id: demands.id }).from(demands).where(and(eq(demands.type, "BUG"), ne(demands.status, "CONCLUIDA"), ne(demands.status, "CANCELADA")));
      return rows.length;
    }, 0),
    safe("pending ideas", async () => {
      const rows = await db.select({ id: projectIdeas.id }).from(projectIdeas).where(inArray(projectIdeas.status, ["NOVA", "EM_ANALISE"]));
      return rows.length;
    }, 0),
    safe("active projects", async () => {
      const rows = await db.select({ id: projects.id }).from(projects).where(eq(projects.status, "active"));
      return rows.length;
    }, 0),
    safe("active goals", async () => {
      const rows = await db.select({ id: goals.id }).from(goals).where(eq(goals.status, "ACTIVE"));
      return rows.length;
    }, 0),
    safe("minutes today", async () => {
      const [row] = await db.select({ total: sql<number>`coalesce(sum(${timeEntries.durationMinutes}), 0)` })
        .from(timeEntries).where(and(gte(timeEntries.startedAt, today), lt(timeEntries.startedAt, tomorrow)));
      return Number(row?.total ?? 0);
    }, 0),
    safe("minutes week", async () => {
      const [row] = await db.select({ total: sql<number>`coalesce(sum(${timeEntries.durationMinutes}), 0)` })
        .from(timeEntries).where(gte(timeEntries.startedAt, weekAgo));
      return Number(row?.total ?? 0);
    }, 0),
    safe("qa", async () => {
      return db.select({ result: qaExecutions.result, count: sql<number>`count(*)` }).from(qaExecutions).groupBy(qaExecutions.result);
    }, [] as Array<{ result: string; count: number }>),
    safe("stale demands", async () => {
      const rows = await db.select({ id: demands.id }).from(demands)
        .where(and(eq(demands.status, "EM_ANDAMENTO"), lt(demands.updatedAt, staleCutoff)));
      return rows.length;
    }, 0),
  ]);

  const qaMap = new Map(qaRows.map((row) => [row.result, Number(row.count ?? 0)]));
  const approved = qaMap.get("APROVADO") ?? 0;
  const reproved = qaMap.get("REPROVADO") ?? 0;
  const blocked = qaMap.get("BLOQUEADO") ?? 0;
  const considered = approved + reproved + blocked;
  const approvalRate = considered ? Math.round((approved / considered) * 100) : 0;
  const qaExecutionsTotal = considered;

  const insights: AssistantInsight[] = [];
  if (overdueTasks > 0) {
    insights.push({
      id: "overdue",
      tone: "danger",
      title: `${overdueTasks} tarefa${overdueTasks === 1 ? "" : "s"} atrasada${overdueTasks === 1 ? "" : "s"}`,
      description: "Priorize o que já venceu antes de iniciar novos itens. Veja a lista ordenada por prazo.",
      href: "/tasks?status=overdue",
      action: "Revisar atrasadas",
    });
  }
  if (openBugs > 0) {
    insights.push({
      id: "bugs",
      tone: "warning",
      title: `${openBugs} bug${openBugs === 1 ? "" : "s"} em aberto`,
      description: "Bugs abertos afetam a percepção de qualidade. Considere reservar um bloco de foco para triagem.",
      href: "/bugs",
      action: "Abrir bugs",
    });
  }
  if (pendingIdeas > 0) {
    insights.push({
      id: "ideas",
      tone: "info",
      title: `${pendingIdeas} ideia${pendingIdeas === 1 ? "" : "s"} aguardando análise`,
      description: "Ideias novas ou em análise podem virar demandas. Revise as mais promissoras e aprove ou descarte.",
      href: "/ideas?status=NOVA",
      action: "Ver ideias",
    });
  }
  if (staleDemands > 0) {
    insights.push({
      id: "stale",
      tone: "warning",
      title: `${staleDemands} demanda${staleDemands === 1 ? "" : "s"} parada${staleDemands === 1 ? "" : "s"} há 14+ dias`,
      description: "Itens em andamento sem atualização podem estar bloqueados. Atualize o status ou registre o impedimento.",
      href: "/demands?status=EM_ANDAMENTO",
      action: "Revisar demandas",
    });
  }
  if (minutesToday === 0 && (now.getHours() >= 14)) {
    insights.push({
      id: "no-time",
      tone: "info",
      title: "Nenhum tempo registrado hoje",
      description: "Use o cronômetro ou o Pomodoro para manter o histórico de produtividade confiável.",
      href: "/time",
      action: "Registrar tempo",
    });
  }
  if (insights.length === 0) {
    insights.push({
      id: "clear",
      tone: "success",
      title: "Nada crítico no radar",
      description: "Sem atrasos relevantes, bugs abertos ou ideias pendentes. Bom momento para avançar em metas de longo prazo.",
      href: "/goals",
      action: "Ver metas",
    });
  }

  return {
    overdueTasks,
    todayTasks,
    openBugs,
    pendingIdeas,
    activeProjects,
    activeGoals,
    minutesToday,
    minutesWeek,
    approvalRate,
    qaExecutions: qaExecutionsTotal,
    staleDemands,
    insights,
    generatedAt: now,
  };
}

export type AssistantAnswer = {
  question: string;
  answer: string;
  links: Array<{ label: string; href: string }>;
};

/** Responde perguntas frequentes de forma determinística, sem depender de serviço externo. */
export async function answerAssistantQuestion(question: string): Promise<AssistantAnswer> {
  const q = question.trim();
  const normalized = q.toLowerCase();
  const snapshot = await getAssistantSnapshot();
  const links: Array<{ label: string; href: string }> = [];

  const add = (label: string, href: string) => links.push({ label, href });
  let answer: string;

  if (/atras|vencid|overdue/.test(normalized)) {
    add("Tarefas atrasadas", "/tasks");
    add("Demandas", "/demands");
    answer = snapshot.overdueTasks
      ? `Você tem ${snapshot.overdueTasks} tarefa(s) atrasada(s). Comece por elas para reduzir o acúmulo. Há também ${snapshot.todayTasks} tarefa(s) com prazo hoje.`
      : `Não há tarefas atrasadas agora. Você tem ${snapshot.todayTasks} tarefa(s) com prazo para hoje.`;
  } else if (/bug|qualidade|qa|teste/.test(normalized)) {
    add("Bugs", "/bugs");
    add("QA e testes", "/qa");
    answer = `Existem ${snapshot.openBugs} bug(s) em aberto. A taxa de aprovação considerando execuções de QA é de ${snapshot.approvalRate}% (${snapshot.qaExecutions} execuções consideradas).`;
  } else if (/projeto/.test(normalized)) {
    add("Projetos", "/projects");
    answer = `Você tem ${snapshot.activeProjects} projeto(s) ativo(s). Use a visão de projetos para identificar itens parados e revisar prazos.`;
  } else if (/ideia/.test(normalized)) {
    add("Ideias", "/ideas");
    answer = snapshot.pendingIdeas
      ? `Há ${snapshot.pendingIdeas} ideia(s) nova(s) ou em análise. Revise, aprove ou descarte para manter o funil limpo.`
      : "Não há ideias pendentes de análise. O banco de ideias está em dia.";
  } else if (/meta|objetivo/.test(normalized)) {
    add("Metas", "/goals");
    answer = `Você tem ${snapshot.activeGoals} meta(s) ativa(s). Registre progresso periodicamente para manter os indicadores atualizados.`;
  } else if (/tempo|produtiv|foco|pomodoro/.test(normalized)) {
    add("Registro de tempo", "/time");
    add("Relatórios", "/reports/productivity");
    answer = `Hoje você registrou ${fmtMinutes(snapshot.minutesToday)} e nos últimos 7 dias ${fmtMinutes(snapshot.minutesWeek)}. Sessões Pomodoro são gravadas automaticamente como apontamentos.`;
  } else if (/demanda|andamento/.test(normalized)) {
    add("Demandas", "/demands");
    answer = `Há ${snapshot.staleDemands} demanda(s) em andamento sem atualização há mais de 14 dias. Vale revisar bloqueios e próximos passos.`;
  } else {
    add("Dashboard", "/dashboard");
    add("Relatórios", "/reports");
    answer = `Resumo de agora: ${snapshot.overdueTasks} tarefa(s) atrasada(s), ${snapshot.openBugs} bug(s) aberto(s), ${snapshot.pendingIdeas} ideia(s) pendente(s), ${snapshot.activeProjects} projeto(s) ativo(s) e ${fmtMinutes(snapshot.minutesToday)} registrados hoje.`;
  }

  return { question: q, answer, links };
}
