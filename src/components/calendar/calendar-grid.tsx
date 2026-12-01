"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDayModal } from "./calendar-day-modal";
import { cn } from "@/lib/utils";

interface DayData {
  date: string;
  isToday: boolean;
  isCurrentMonth: boolean;
  items: { kind: string; id: string; title: string; href: string }[];
}

interface CalendarGridProps {
  days: DayData[];
  view: "month" | "week" | "day";
  weekStartsOn: "sunday" | "monday";
}

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const WEEKDAYS_MON = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export function CalendarGrid({ days, view, weekStartsOn }: CalendarGridProps) {
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const router = useRouter();
  const weekdays = weekStartsOn === "monday" ? WEEKDAYS_MON : WEEKDAYS;

  return (
    <>
      {view === "month" && (
        <div className="grid grid-cols-7 gap-1 mb-2">
          {weekdays.map((wd) => (
            <div key={wd} className="text-center text-xs font-medium text-muted-foreground py-2">
              {wd}
            </div>
          ))}
        </div>
      )}
      <div className={`grid gap-1.5 ${view === "month" ? "grid-cols-7" : "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"}`}>
        {days.map((day) => {
          const isToday = day.isToday;
          return (
            <button
              key={day.date}
              onClick={() => setSelectedDay(day.date)}
              className={`relative rounded-xl border p-2 min-h-[100px] text-left transition-all duration-200 hover:shadow-sm cursor-pointer ${
                isToday
                  ? "border-primary/50 bg-primary/5 ring-1 ring-primary/20"
                  : day.isCurrentMonth || view !== "month"
                  ? "border-border/50 bg-card hover:border-primary/30"
                  : "border-border/30 bg-muted/30 opacity-50"
              }`}
            >
              <div className={`text-xs font-semibold mb-1.5 flex items-center justify-between ${
                isToday ? "text-primary" : "text-muted-foreground"
              }`}>
                <span>{new Date(day.date + "T00:00:00").getDate()}</span>
                {isToday && <span className="size-1.5 rounded-full bg-primary" />}
              </div>
              <div className="space-y-1">
                {day.items.map((i) => (
                  <a
                    key={`${i.kind}-${i.id}`}
                    href={i.href}
                    onClick={(e) => e.stopPropagation()}
                    className={`block text-xs rounded-lg px-2 py-1 truncate transition-colors hover:shadow-sm ${
                      i.kind === "task"
                        ? "bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-950/60"
                        : "bg-primary/10 text-primary hover:bg-primary/20"
                    }`}
                  >
                    <span className="mr-1">{i.kind === "task" ? "🗒" : "📅"}</span>
                    {i.title}
                  </a>
                ))}
                {day.items.length === 0 && (
                  <div className="text-xs text-muted-foreground/40 text-center py-2">+</div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {selectedDay && (
        <CalendarDayModal
          date={selectedDay}
          onClose={() => setSelectedDay(null)}
          onCreated={() => router.refresh()}
        />
      )}
    </>
  );
}
