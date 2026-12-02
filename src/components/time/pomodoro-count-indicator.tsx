"use client";

import { useEffect, useState } from "react";
import { Timer } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const STORAGE_KEY = "workhub.pomodoro.v1";

function readCompleted(): number {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (!raw) return 0;
    const p = JSON.parse(raw) as { completed?: number };
    return Math.max(0, Math.floor(p?.completed ?? 0));
  } catch { return 0; }
}

/** Compact indicator for Pomodoro sessions completed (persisted client-side; Pomodoro is not stored server-side). */
export function PomodoroCountIndicator() {
  const [count, setCount] = useState<number>(0);

  useEffect(() => {
    const sync = () => setCount(readCompleted());
    // Defer initial read to avoid setState synchronously in effect; subscribe for updates.
    const t = setTimeout(sync, 0);
    window.addEventListener("pomodoro-updated", sync);
    window.addEventListener("storage", sync);
    return () => { clearTimeout(t); window.removeEventListener("pomodoro-updated", sync); window.removeEventListener("storage", sync); };
  }, []);

  return (
    <Card className="transition-shadow">
      <CardContent className="flex items-center gap-3 p-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400"><Timer className="size-4" /></span>
        <div className="min-w-0">
          <p className="text-2xl font-semibold leading-none tabular-nums">{count}</p>
          <p className="mt-1 truncate text-xs font-medium text-muted-foreground">Pomodoros concluídos</p>
        </div>
      </CardContent>
    </Card>
  );
}
