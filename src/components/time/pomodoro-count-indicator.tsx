import { Timer } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { fmtMinutes } from "@/components/time/format";

/** Indicador de sessões Pomodoro persistidas no servidor (time_entries com source POMODORO). */
export function PomodoroCountIndicator({ count = 0, minutes = 0 }: { count?: number; minutes?: number }) {
  return (
    <Card className="transition-shadow">
      <CardContent className="flex items-center gap-3 p-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400"><Timer className="size-4" /></span>
        <div className="min-w-0">
          <p className="text-2xl font-semibold leading-none tabular-nums">{count}</p>
          <p className="mt-1 truncate text-xs font-medium text-muted-foreground">Pomodoros · {fmtMinutes(minutes)}</p>
        </div>
      </CardContent>
    </Card>
  );
}
