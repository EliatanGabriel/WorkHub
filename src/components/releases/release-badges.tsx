import { Badge } from "@/components/ui/badge";

export const RELEASE_STATUS_LABELS: Record<string, string> = {
  PLANNED: "Planejada",
  IN_PROGRESS: "Em andamento",
  RELEASED: "Lançada",
  CANCELLED: "Cancelada",
};

const STATUS_CLASS: Record<string, string> = {
  PLANNED: "border-slate-500/30 bg-slate-500/10 text-slate-600 dark:text-slate-400",
  IN_PROGRESS: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  RELEASED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  CANCELLED: "border-border bg-muted/50 text-muted-foreground",
};

export function ReleaseStatusBadge({ status }: { status?: string | null }) {
  const key = status ?? "PLANNED";
  return <Badge variant="outline" className={`text-[11px] ${STATUS_CLASS[key] ?? ""}`}>{RELEASE_STATUS_LABELS[key] ?? key}</Badge>;
}
