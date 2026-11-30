import {
  automationTriggerValues,
  demandPriorityValues,
  type AutomationConfig,
  type AutomationTrigger,
  type AutomationType,
} from "@/lib/db/schema";

export const TERMINAL_STATUSES = ["CONCLUIDA", "CANCELADA"] as const;

export const CI_CHECKS = [
  { name: "lint", command: "npm run lint" },
  { name: "typecheck", command: "npm run typecheck" },
  { name: "test", command: "npm run test" },
  { name: "test:integration", command: "npm run test:integration" },
  { name: "build", command: "npm run build" },
] as const;

export type DefaultAutomation = {
  key: string;
  name: string;
  type: AutomationType;
  trigger: AutomationTrigger;
  enabled: boolean;
  intervalMinutes: number;
  config: AutomationConfig;
};

export const DEFAULT_AUTOMATIONS: DefaultAutomation[] = [
  {
    key: "deadline_reminder",
    name: "Lembrete de prazos",
    type: "DEADLINE_REMINDER",
    trigger: "SCHEDULE",
    enabled: true,
    intervalMinutes: 60,
    config: { windowDays: 3 },
  },
  {
    key: "bug_escalation",
    name: "Escalação de bugs",
    type: "BUG_ESCALATION",
    trigger: "SCHEDULE",
    enabled: true,
    intervalMinutes: 120,
    config: { promotePriority: true, bugPriority: "CRITICA", maxBugsPerRun: 10 },
  },
  {
    key: "ci_trigger",
    name: "Checks locais de CI",
    type: "CI_TRIGGER",
    trigger: "CI",
    enabled: true,
    intervalMinutes: 60,
    config: { checks: CI_CHECKS.map((check) => check.name), webhook: false },
  },
];

export function isAutomationTrigger(value: unknown): value is AutomationTrigger {
  return automationTriggerValues.includes(value as AutomationTrigger);
}

export function isDemandPriority(value: unknown): value is "BAIXA" | "MEDIA" | "ALTA" | "CRITICA" {
  return demandPriorityValues.includes(value as "BAIXA" | "MEDIA" | "ALTA" | "CRITICA");
}

export function clampIntervalMinutes(value: unknown, fallback = 60): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(Math.floor(parsed), 10080);
}

export function parseWindowDays(config: AutomationConfig): number {
  const parsed = Number(config.windowDays);
  if (!Number.isFinite(parsed) || parsed < 1) return 3;
  return Math.min(Math.floor(parsed), 365);
}

export function isOpenStatus(status: string): boolean {
  return !TERMINAL_STATUSES.includes(status as (typeof TERMINAL_STATUSES)[number]);
}

export function horizonFrom(now: Date, windowDays: number): Date {
  return new Date(now.getTime() + windowDays * 86_400_000);
}

export type DueInput = {
  id: string;
  title: string;
  status: string;
  dueDate: Date | null;
};

export type DueReminder = {
  id: string;
  title: string;
  status: string;
  dueDate: Date;
  overdue: boolean;
};

export function selectDueReminders(items: readonly DueInput[], now: Date, windowDays: number): DueReminder[] {
  const horizon = horizonFrom(now, windowDays).getTime();
  const nowMs = now.getTime();
  return items
    .filter((item) => item.dueDate !== null && isOpenStatus(item.status) && item.dueDate.getTime() <= horizon)
    .map((item) => ({
      id: item.id,
      title: item.title,
      status: item.status,
      dueDate: item.dueDate as Date,
      overdue: (item.dueDate as Date).getTime() < nowMs,
    }))
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
}

export type OverdueBugInput = {
  id: string;
  title: string;
  priority: string;
  status: string;
  dueDate: Date | null;
};

export type FailedExecutionInput = {
  id: string;
  demandId: string | null;
  result: string;
  title?: string | null;
  code?: string | null;
  observations?: string | null;
};

export type BugEscalationPlan = {
  promote: Array<{ id: string; title: string; from: string }>;
  escalate: Array<{ id: string; title: string }>;
  createBugs: Array<{ executionId: string; title: string; description?: string }>;
};

export function planBugEscalation(input: {
  bugs: readonly OverdueBugInput[];
  failedExecutions: readonly FailedExecutionInput[];
  now: Date;
  promotePriority?: boolean;
  maxBugs?: number;
}): BugEscalationPlan {
  const nowMs = input.now.getTime();
  const promotePriority = input.promotePriority !== false;
  const maxBugs = Math.max(0, Math.floor(Number(input.maxBugs ?? 10)) || 10);
  const overdue = input.bugs.filter(
    (bug) => bug.dueDate !== null && bug.dueDate.getTime() < nowMs && isOpenStatus(bug.status),
  );
  const promote = overdue
    .filter((bug) => bug.priority !== "CRITICA" && promotePriority)
    .map((bug) => ({ id: bug.id, title: bug.title, from: bug.priority }));
  const escalate = overdue
    .filter((bug) => bug.priority === "CRITICA")
    .map((bug) => ({ id: bug.id, title: bug.title }));
  const createBugs = input.failedExecutions
    .filter((execution) => execution.result === "REPROVADO" && execution.demandId === null)
    .slice(0, maxBugs)
    .map((execution) => {
      const description = execution.observations?.trim();
      return {
        executionId: execution.id,
        title: `Bug QA: ${execution.title || execution.code || execution.id}`,
        ...(description ? { description } : {}),
      };
    });
  return { promote, escalate, createBugs };
}

export type CiCheck = { name: string; command: string };

export function resolveCiChecks(config: AutomationConfig): CiCheck[] {
  const raw = config.checks;
  if (!Array.isArray(raw)) return CI_CHECKS.map((check) => ({ ...check }));
  const checks = raw
    .map((entry): CiCheck | null => {
      if (typeof entry === "string" && entry.trim()) {
        const name = entry.trim();
        return { name, command: `npm run ${name}` };
      }
      if (entry && typeof entry === "object" && "name" in entry) {
        const name = String(entry.name).trim();
        if (!name) return null;
        const command = "command" in entry && typeof entry.command === "string" ? entry.command : `npm run ${name}`;
        return { name, command };
      }
      return null;
    })
    .filter((check): check is CiCheck => check !== null);
  return checks.length ? checks : CI_CHECKS.map((check) => ({ ...check }));
}

export function buildDedupeKey(input: {
  key: string;
  trigger: AutomationTrigger;
  intervalMinutes: number;
}, now: Date): string | null {
  if (input.trigger === "MANUAL") return null;
  const minutes = clampIntervalMinutes(input.intervalMinutes);
  const bucket = Math.floor(now.getTime() / (minutes * 60_000));
  return `${input.key}:${input.trigger.toLowerCase()}:${bucket}`;
}

export function nextRunDate(now: Date, intervalMinutes: number): Date {
  return new Date(now.getTime() + clampIntervalMinutes(intervalMinutes) * 60_000);
}
