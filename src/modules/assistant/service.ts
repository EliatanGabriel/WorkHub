import { and, gte, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { projectIdeas, projects, timeEntries } from "@/lib/db/schema";
import { fmtMinutes } from "@/components/time/format";
import { getCoreMetrics, getStaleDemandsCount, type CoreMetrics } from "@/modules/metrics/service";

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

  const [core, pendingIdeas, minutesToday, minutesWeek, staleDemands] = await Promise.all([
    safe("core metrics", () => getCoreMetrics(), null as CoreMetrics | null),
    safe("pending ideas", async () => {
      const rows = await db.select({ id: projectIdeas.id }).from(projectIdeas).where(inArray(projectIdeas.status, ["NOVA", "EM_ANALISE"]));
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
    safe("stale demands", () => getStaleDemandsCount(14, now), 0),
  ]);

  const overdueTasks = core?.tasks.overdue ?? 0;
  const todayTasks = core?.tasks.dueToday ?? 0;
  const openBugs = core?.demands.openBugs ?? 0;
  const activeProjects = core?.projects.active ?? 0;
  const approvalRate = core?.qa.approvalRate ?? 0;
  const qaExecutionsTotal = core?.qa.considered ?? 0;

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
      description: "Ideias novas ou em análise podem virar funcionalidades ou demandas. Revise as mais promissoras e aprove ou descarte.",
      href: "/ideas?status=NOVA",
      action: "Ver ideias",
    });
  }
  if (staleDemands > 0) {
    insights.push({
      id: "stale",
      tone: "warning",
      title: `${staleDemands} demanda${staleDemands === 1 ? "" : "s"} parada${staleDemands === 1 ? "" : "s"} há 14+ dias`,
      description: "Demandas em andamento sem atualização podem estar bloqueadas. Atualize o status ou registre o impedimento.",
      href: "/bugs?status=EM_ANDAMENTO",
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
      description: "Sem atrasos relevantes, bugs abertos ou ideias pendentes. Bom momento para avançar em projetos em andamento.",
      href: "/projects",
      action: "Ver projetos",
    });
  }

  return {
    overdueTasks,
    todayTasks,
    openBugs,
    pendingIdeas,
    activeProjects,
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
  const normalizeName = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const allProjects = /projeto/.test(normalized)
    ? await db.select({ id: projects.id, name: projects.name }).from(projects).catch(() => [] as Array<{ id: string; name: string }>)
    : [];
  const matchedProject = allProjects.find((proj) => normalizeName(proj.name).length >= 3 && normalizeName(q).includes(normalizeName(proj.name))) ?? null;
  const links: Array<{ label: string; href: string }> = [];

  const add = (label: string, href: string) => links.push({ label, href });
  let answer: string;

  if (/atras|vencid|overdue/.test(normalized)) {
    add("Tarefas atrasadas", "/tasks");
    add("Bugs", "/bugs");
    answer = snapshot.overdueTasks
      ? `Você tem ${snapshot.overdueTasks} tarefa(s) atrasada(s). Comece por elas para reduzir o acúmulo. Há também ${snapshot.todayTasks} tarefa(s) com prazo hoje.`
      : `Não há tarefas atrasadas agora. Você tem ${snapshot.todayTasks} tarefa(s) com prazo para hoje.`;
  } else if (/prioridade|urgente|mais importante|resolver.*semana|esta semana/.test(normalized)) {
    const { getPriorityItems } = await import("@/modules/priorities/service");
    const items = await getPriorityItems({ limit: 5 });
    for (const item of items) add(item.title, item.href);
    add("Central de prioridades", "/priorities");
    answer = items.length
      ? `Itens mais urgentes agora (pontuação calculada): ${items.map((i) => `${i.title} (${i.score})`).join("; ")}.`
      : "Nada exige atenção imediata no momento.";
  } else if (matchedProject) {
    const { listProjectHealth, getDemandMetrics } = await import("@/modules/metrics/service");
    const [health, demandMetrics] = await Promise.all([
      listProjectHealth().then((list) => list.find((h) => h.projectId === matchedProject.id) ?? null),
      getDemandMetrics({ projectId: matchedProject.id }),
    ]);
    add(matchedProject.name, `/projects/${matchedProject.id}`);
    add("Planejamento", `/projects/planning/${matchedProject.id}`);
    const levelLabel = health?.level === "healthy" ? "saudável" : health?.level === "attention" ? "em atenção" : health?.level === "critical" ? "crítico" : "sem dados suficientes";
    const topFactors = health?.factors.slice(0, 3).map((f) => f.label).join("; ") ?? "";
    answer = `Projeto ${matchedProject.name}: saúde ${levelLabel}${health?.score !== null && health?.score !== undefined ? ` (${health.score}/100)` : ""}, ${demandMetrics.openBugs} bug(s) aberto(s) e ${demandMetrics.openDemands} demanda(s) aberta(s).${topFactors ? ` Principais fatores: ${topFactors}.` : ""}`;
  } else if (/risco|saúde|saudavel|crítico|critico/.test(normalized)) {
    const { listProjectHealth } = await import("@/modules/metrics/service");
    const health = (await listProjectHealth()).filter((h) => h.level === "critical" || h.level === "attention");
    health.sort((a, b) => (a.score ?? 100) - (b.score ?? 100));
    for (const h of health.slice(0, 5)) add(h.projectName, `/projects/${h.projectId}`);
    add("Projetos", "/projects");
    answer = health.length
      ? `Projetos em atenção/crítico: ${health.slice(0, 5).map((h) => `${h.projectName} (${h.score ?? "sem dados"})`).join("; ")}.`
      : "Nenhum projeto está em atenção ou crítico no momento.";
  } else if (/sem atividade|inativ/.test(normalized)) {
    const { listProjectHealth } = await import("@/modules/metrics/service");
    const health = (await listProjectHealth()).filter((h) => h.level === "unknown" || h.factors.some((f) => f.key === "inactivity"));
    for (const h of health.slice(0, 5)) add(h.projectName, `/projects/${h.projectId}`);
    add("Projetos", "/projects");
    answer = health.length
      ? `Projetos sem atividade recente ou sem dados: ${health.slice(0, 5).map((h) => h.projectName).join("; ")}.`
      : "Todos os projetos têm atividade recente registrada.";
  } else if (/andamento|parada/.test(normalized)) {
    add("Bugs", "/bugs");
    answer = `Há ${snapshot.staleDemands} demanda(s) em andamento sem atualização há mais de 14 dias. Vale revisar bloqueios e próximos passos.`;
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
  } else if (/tempo|produtiv|foco|pomodoro/.test(normalized)) {
    add("Registro de tempo", "/time");
    add("Relatórios", "/reports/productivity");
    answer = `Hoje você registrou ${fmtMinutes(snapshot.minutesToday)} e nos últimos 7 dias ${fmtMinutes(snapshot.minutesWeek)}. Sessões Pomodoro são gravadas automaticamente como apontamentos.`;
  } else {
    add("Dashboard", "/dashboard");
    add("Relatórios", "/reports");
    answer = `Resumo de agora: ${snapshot.overdueTasks} tarefa(s) atrasada(s), ${snapshot.openBugs} bug(s) aberto(s), ${snapshot.pendingIdeas} ideia(s) pendente(s), ${snapshot.activeProjects} projeto(s) ativo(s) e ${fmtMinutes(snapshot.minutesToday)} registrados hoje.`;
  }

  return { question: q, answer, links };
}
