/** Shared Bug Management constants + status/priority/severity helpers. */

export const BUG_SEVERITIES = ["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const;
export type BugSeverity = (typeof BUG_SEVERITIES)[number];

export const BUG_SEVERITY_LABELS: Record<string, string> = { CRITICAL: "Crítica", HIGH: "Alta", MEDIUM: "Média", LOW: "Baixa" };

export const BUG_PRIORITIES = ["URGENTE", "ALTA", "MEDIA", "BAIXA"] as const;
export type BugPriority = (typeof BUG_PRIORITIES)[number];

export const BUG_PRIORITY_LABELS: Record<string, string> = { URGENTE: "Urgente", ALTA: "Alta", MEDIA: "Média", BAIXA: "Baixa", CRITICA: "Crítica" };
export const BUG_PRIORITY_RANK: Record<string, number> = { URGENTE: 0, CRITICA: 0, ALTA: 1, MEDIA: 2, BAIXA: 3 };

/** Required bug statuses. */
export const BUG_STATUSES = ["ABERTO", "EM_ANALISE", "EM_DESENVOLVIMENTO", "CORRIGIDO", "AGUARDANDO_RETESTE", "REPROVADO", "FECHADO"] as const;
export type BugStatus = (typeof BUG_STATUSES)[number];

export const BUG_STATUS_LABELS: Record<string, string> = {
  ABERTO: "Aberto",
  EM_ANALISE: "Em análise",
  EM_DESENVOLVIMENTO: "Em desenvolvimento",
  CORRIGIDO: "Corrigido",
  AGUARDANDO_RETESTE: "Aguardando reteste",
  REPROVADO: "Reprovado",
  FECHADO: "Fechado",
  // Legacy shared `demands` statuses
  BACKLOG: "Aberto",
  A_FAZER: "A fazer",
  EM_ANDAMENTO: "Em desenvolvimento",
  EM_REVISAO: "Em revisão",
  CONCLUIDA: "Concluída",
  CANCELADA: "Cancelada",
};

/** Kanban columns = required statuses. Legacy statuses are mapped. */
export const BUG_KANBAN_STATUSES = [...BUG_STATUSES];

/** `status` values considered "closed". */
export const BUG_CLOSED_STATUSES = ["FECHADO", "CONCLUIDA", "CANCELADA"];
/** `status` values considered "resolved"/corrigidos. */
export const BUG_RESOLVED_STATUSES = ["CORRIGIDO", "FECHADO", "CONCLUIDA"];

export function isBugClosed(status: string) { return BUG_CLOSED_STATUSES.includes(status); }
export function isBugResolved(status: string) { return BUG_RESOLVED_STATUSES.includes(status); }

/** Map legacy `demands` statuses to the required bug status set. */
export function kanbanStatus(status: string): string {
  if (BUG_STATUSES.includes(status as BugStatus)) return status;
  if (status === "BACKLOG" || status === "A_FAZER") return "ABERTO";
  if (status === "EM_ANDAMENTO") return "EM_DESENVOLVIMENTO";
  if (status === "EM_REVISAO") return "AGUARDANDO_RETESTE";
  if (status === "CONCLUIDA") return "CORRIGIDO";
  if (status === "CANCELADA") return "FECHADO";
  return "ABERTO";
}

export function bugStatusLabel(status?: string | null) { return BUG_STATUS_LABELS[status ?? "ABERTO"] ?? status ?? "Aberto"; }
export function bugPriorityLabel(priority?: string | null) { return BUG_PRIORITY_LABELS[priority ?? "MEDIA"] ?? priority ?? "Média"; }
export function bugSeverityLabel(severity?: string | null) { return BUG_SEVERITY_LABELS[severity ?? "MEDIUM"] ?? severity ?? "Média"; }
