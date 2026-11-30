import { and, desc, eq, isNotNull, isNull, lt, notInArray } from "drizzle-orm";
import { logActivity } from "@/lib/activity";
import { db } from "@/lib/db/client";
import { demands, qaCases, qaExecutions, tasks, type AutomationType } from "@/lib/db/schema";
import { createBugFromExecution } from "@/modules/qa/service";
import {
  isDemandPriority,
  parseWindowDays,
  planBugEscalation,
  resolveCiChecks,
  selectDueReminders,
  TERMINAL_STATUSES,
} from "./rules";
import type { AutomationHandler, AutomationHandlerResult, AutomationHandlerContext } from "./types";

const deadlineReminderHandler: AutomationHandler = async (context) => {
  const now = context.now;
  const windowDays = parseWindowDays(context.config);
  const terminal = [...TERMINAL_STATUSES];
  const [taskRows, demandRows] = await Promise.all([
    db.select({ id: tasks.id, title: tasks.title, status: tasks.status, dueDate: tasks.dueDate })
      .from(tasks)
      .where(and(isNotNull(tasks.dueDate), notInArray(tasks.status, terminal)))
      .orderBy(tasks.dueDate),
    db.select({ id: demands.id, title: demands.title, status: demands.status, dueDate: demands.dueDate })
      .from(demands)
      .where(and(isNotNull(demands.dueDate), notInArray(demands.status, terminal)))
      .orderBy(demands.dueDate),
  ]);
  const reminders = [
    ...selectDueReminders(taskRows, now, windowDays).map((item) => ({ ...item, entityType: "task" })),
    ...selectDueReminders(demandRows, now, windowDays).map((item) => ({ ...item, entityType: "demand" })),
  ];
  for (const item of reminders) {
    await logActivity({
      action: "automation.deadline.reminder",
      entityType: item.entityType,
      entityId: item.id,
      metadata: {
        title: item.title,
        dueDate: item.dueDate.toISOString(),
        overdue: item.overdue,
        automationKey: context.automation.key,
      },
    });
  }
  const taskIds = reminders.filter((item) => item.entityType === "task").map((item) => item.id);
  const demandIds = reminders.filter((item) => item.entityType === "demand").map((item) => item.id);
  return {
    itemsAffected: reminders.length,
    summary: {
      windowDays,
      horizon: new Date(now.getTime() + windowDays * 86_400_000).toISOString(),
      tasks: taskIds,
      demands: demandIds,
      overdue: reminders.filter((item) => item.overdue).length,
    },
  };
};

const bugEscalationHandler: AutomationHandler = async (context) => {
  const config = context.config;
  const maxBugsPerRun = Math.max(1, Math.floor(Number(config.maxBugsPerRun ?? 10)) || 10);
  const [bugRows, failedRows] = await Promise.all([
    db.select({ id: demands.id, title: demands.title, status: demands.status, priority: demands.priority, dueDate: demands.dueDate })
      .from(demands)
      .where(and(
        eq(demands.type, "BUG"),
        notInArray(demands.status, [...TERMINAL_STATUSES]),
        isNotNull(demands.dueDate),
        lt(demands.dueDate, context.now),
      )),
    db.select({
      id: qaExecutions.id,
      demandId: qaExecutions.demandId,
      result: qaExecutions.result,
      title: qaCases.title,
      code: qaCases.code,
      observations: qaExecutions.observations,
    })
      .from(qaExecutions)
      .leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id))
      .where(and(eq(qaExecutions.result, "REPROVADO"), isNull(qaExecutions.demandId)))
      .orderBy(desc(qaExecutions.executedAt))
      .limit(maxBugsPerRun),
  ]);
  const plan = planBugEscalation({
    bugs: bugRows,
    failedExecutions: failedRows,
    now: context.now,
    promotePriority: config.promotePriority !== false,
    maxBugs: maxBugsPerRun,
  });
  const bugPriority = isDemandPriority(config.bugPriority) ? config.bugPriority : "CRITICA";
  const promoted: string[] = [];
  for (const item of plan.promote) {
    await db.update(demands).set({ priority: "CRITICA", updatedAt: context.now }).where(eq(demands.id, item.id));
    await logActivity({
      action: "automation.bug.escalation.priority",
      entityType: "demand",
      entityId: item.id,
      metadata: { from: item.from, to: "CRITICA", title: item.title },
    });
    promoted.push(item.id);
  }
  for (const item of plan.escalate) {
    await logActivity({
      action: "automation.bug.escalation.deadline",
      entityType: "demand",
      entityId: item.id,
      metadata: { title: item.title, priority: "CRITICA", automationKey: context.automation.key },
    });
  }
  const created: Array<{ executionId: string; demandId: string; duplicate: boolean }> = [];
  for (const candidate of plan.createBugs) {
    const result = await createBugFromExecution(candidate.executionId, {
      title: candidate.title,
      description: candidate.description,
      priority: bugPriority,
    });
    created.push({ executionId: candidate.executionId, ...result });
    await logActivity({
      action: "automation.bug.escalation.created",
      entityType: "demand",
      entityId: result.demandId,
      metadata: { executionId: candidate.executionId, duplicate: result.duplicate },
    });
  }
  return {
    itemsAffected: promoted.length + plan.escalate.length + created.length,
    summary: {
      overdueBugs: plan.escalate.map((item) => item.id),
      promoted,
      created,
      failedExecutions: failedRows.length,
      bugPriority,
    },
  };
};

const ciTriggerHandler: AutomationHandler = async (context: AutomationHandlerContext): Promise<AutomationHandlerResult> => {
  const checks = resolveCiChecks(context.config);
  return {
    itemsAffected: checks.length,
    summary: {
      checks,
      source: "local",
      webhook: false,
      note: "Resumo dos scripts locais; nenhum webhook externo foi acionado.",
    },
  };
};

export const automationHandlers: Record<AutomationType, AutomationHandler> = {
  DEADLINE_REMINDER: deadlineReminderHandler,
  BUG_ESCALATION: bugEscalationHandler,
  CI_TRIGGER: ciTriggerHandler,
};
