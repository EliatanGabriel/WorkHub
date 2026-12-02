import { Badge } from "@/components/ui/badge";

export const SEVERITY_LABELS: Record<string, string> = { LOW: "Baixa", MEDIUM: "Média", HIGH: "Alta", CRITICAL: "Crítica" };
export const STATUS_LABELS: Record<string, string> = {
  BACKLOG: "Backlog",
  A_FAZER: "A fazer",
  EM_ANDAMENTO: "Em andamento",
  EM_REVISAO: "Em revisão",
  CONCLUIDA: "Concluída",
  CANCELADA: "Cancelada",
};

// discrete, theme-respecting severity colors
const SEVERITY_CLASS: Record<string, string> = {
  CRITICAL: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
  HIGH: "border-orange-500/30 bg-orange-500/10 text-orange-600 dark:text-orange-400",
  MEDIUM: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  LOW: "border-slate-500/30 bg-slate-500/10 text-slate-600 dark:text-slate-400",
};

const STATUS_CLASS: Record<string, string> = {
  BACKLOG: "border-slate-500/30 bg-slate-500/10 text-slate-600 dark:text-slate-400",
  A_FAZER: "border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400",
  EM_ANDAMENTO: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  EM_REVISAO: "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400",
  CONCLUIDA: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  CANCELADA: "border-border bg-muted/50 text-muted-foreground",
};

export function SeverityBadge({ severity }: { severity?: string | null }) {
  const key = severity ?? "MEDIUM";
  return <Badge variant="outline" className={`text-[11px] ${SEVERITY_CLASS[key] ?? ""}`}>{SEVERITY_LABELS[key] ?? key}</Badge>;
}

export function StatusBadge({ status }: { status?: string | null }) {
  const key = status ?? "BACKLOG";
  return <Badge variant="outline" className={`text-[11px] ${STATUS_CLASS[key] ?? ""}`}>{STATUS_LABELS[key] ?? key}</Badge>;
}
