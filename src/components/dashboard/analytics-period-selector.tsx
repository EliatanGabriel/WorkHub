"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CalendarDays } from "lucide-react";
import type { AnalyticsPeriod } from "@/modules/dashboard/service";

const PERIODS: { id: AnalyticsPeriod; label: string }[] = [
  { id: "7d", label: "7 dias" },
  { id: "30d", label: "30 dias" },
  { id: "90d", label: "90 dias" },
  { id: "custom", label: "Personalizado" },
];

function toDateKey(date = new Date()) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function addDaysKey(key: string, amount: number) {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + amount, 12));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

export function AnalyticsPeriodSelector({
  period,
  selectedRangeLabel,
  periodLabel,
  customFrom,
  customTo,
}: {
  period: AnalyticsPeriod;
  selectedRangeLabel?: string;
  periodLabel?: string;
  customFrom?: string;
  customTo?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [from, setFrom] = useState(customFrom ?? addDaysKey(toDateKey(), -29));
  const [to, setTo] = useState(customTo ?? toDateKey());

  function navigate(nextPeriod: AnalyticsPeriod, nextFrom?: string, nextTo?: string) {
    const next = new URLSearchParams(searchParams.toString());
    next.set("period", nextPeriod);
    if (nextPeriod === "custom") {
      const fromValue = nextFrom ?? from;
      const toValue = nextTo ?? to;
      if (fromValue) next.set("from", fromValue); else next.delete("from");
      if (toValue) next.set("to", toValue); else next.delete("to");
    } else {
      next.delete("from");
      next.delete("to");
    }
    router.push(`${pathname}?${next.toString()}`);
  }

  return (
    <div className="flex flex-col gap-2" aria-label="Seletor de período">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Período">
        {PERIODS.map((item) => (
          <Button
            key={item.id}
            type="button"
            size="sm"
            variant={period === item.id ? "default" : "ghost"}
            className="h-8 px-2.5"
            aria-pressed={period === item.id}
            onClick={() => navigate(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      {period === "custom" && (
        <div className="flex flex-wrap items-end gap-2 rounded-lg border bg-muted/20 p-2.5">
          <label className="space-y-1">
            <span className="block text-[11px] font-medium text-muted-foreground">De</span>
            <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-8 w-[150px]" aria-label="Data inicial" />
          </label>
          <label className="space-y-1">
            <span className="block text-[11px] font-medium text-muted-foreground">Até</span>
            <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="h-8 w-[150px]" aria-label="Data final" />
          </label>
          <Button type="button" size="sm" className="h-8" onClick={() => navigate("custom", from, to)}>Aplicar</Button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-card px-2 py-1">
          <CalendarDays className="size-3" />
          Período selecionado: {periodLabel ?? PERIODS.find((item) => item.id === period)?.label ?? period}
        </span>
        {selectedRangeLabel && <span className="rounded-md border border-border/60 bg-card px-2 py-1">{selectedRangeLabel}</span>}
      </div>
    </div>
  );
}