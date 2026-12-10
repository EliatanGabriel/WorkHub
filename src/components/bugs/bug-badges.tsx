import { Badge } from "@/components/ui/badge";
import { BUG_PRIORITY_LABELS, BUG_SEVERITY_LABELS, BUG_STATUS_LABELS } from "@/lib/bugs";

export const SEVERITY_LABELS: Record<string, string> = BUG_SEVERITY_LABELS;
export const STATUS_LABELS: Record<string, string> = BUG_STATUS_LABELS;
export const PRIORITY_LABELS: Record<string, string> = BUG_PRIORITY_LABELS;

// discrete, theme-respecting severity colors
const SEVERITY_CLASS: Record<string, string> = {
  CRITICAL: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
  HIGH: "border-orange-500/30 bg-orange-500/10 text-orange-600 dark:text-orange-400",
  MEDIUM: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  LOW: "border-slate-500/30 bg-slate-500/10 text-slate-600 dark:text-slate-400",
};

const PRIORITY_CLASS: Record<string, string> = {
  URGENTE: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
  CRITICA: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
  ALTA: "border-orange-500/30 bg-orange-500/10 text-orange-600 dark:text-orange-400",
  MEDIA: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  BAIXA: "border-slate-500/30 bg-slate-500/10 text-slate-600 dark:text-slate-400",
};

const STATUS_CLASS: Record<string, string> = {
  ABERTO: "border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400",
  BACKLOG: "border-slate-500/30 bg-slate-500/10 text-slate-600 dark:text-slate-400",
  A_FAZER: "border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400",
  EM_ANALISE: "border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
  EM_DESENVOLVIMENTO: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  EM_ANDAMENTO: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  CORRIGIDO: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  CONCLUIDA: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  AGUARDANDO_RETESTE: "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400",
  EM_REVISAO: "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400",
  REPROVADO: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
  FECHADO: "border-border bg-muted/50 text-muted-foreground",
  CANCELADA: "border-border bg-muted/50 text-muted-foreground",
};

export function SeverityBadge({ severity }: { severity?: string | null }) {
  const key = severity ?? "MEDIUM";
  return <Badge variant="outline" className={`text-[11px] ${SEVERITY_CLASS[key] ?? ""}`}>{SEVERITY_LABELS[key] ?? key}</Badge>;
}

export function StatusBadge({ status }: { status?: string | null }) {
  const key = status ?? "ABERTO";
  return <Badge variant="outline" className={`text-[11px] ${STATUS_CLASS[key] ?? ""}`}>{STATUS_LABELS[key] ?? key}</Badge>;
}

export function PriorityBadge({ priority }: { priority?: string | null }) {
  const key = priority ?? "MEDIA";
  return <Badge variant="outline" className={`text-[11px] ${PRIORITY_CLASS[key] ?? ""}`}>{PRIORITY_LABELS[key] ?? key}</Badge>;
}
