import { CalendarDays, CheckCircle2, FileText, FlaskConical, Wrench } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ActivityReportCategory } from "@/lib/db/schema";
import { cn } from "@/lib/utils";

export const activityReportCategoryMeta: Record<ActivityReportCategory, { icon: LucideIcon; tone: string }> = {
  Pesquisa: { icon: FlaskConical, tone: "bg-blue-500/10 text-blue-600 dark:text-blue-400" },
  "Visita técnica": { icon: Wrench, tone: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
  Reunião: { icon: CalendarDays, tone: "bg-violet-500/10 text-violet-600 dark:text-violet-400" },
  Acompanhamento: { icon: CheckCircle2, tone: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  Outros: { icon: FileText, tone: "bg-muted text-muted-foreground" },
};

export function ActivityReportCategoryIcon({ category, className }: { category: ActivityReportCategory; className?: string }) {
  const meta = activityReportCategoryMeta[category] ?? activityReportCategoryMeta.Outros;
  const Icon = meta.icon;
  return <Icon className={cn(className, meta.tone)} aria-hidden={true} />;
}
