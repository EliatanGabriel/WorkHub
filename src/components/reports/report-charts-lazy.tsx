"use client";

import dynamic from "next/dynamic";
import { Card, CardContent } from "@/components/ui/card";

function ChartFallback() {
  return <Card><CardContent className="flex h-[288px] items-center justify-center text-sm text-muted-foreground">Carregando gráfico…</CardContent></Card>;
}

export const CountBarChart = dynamic(() => import("./report-charts").then((m) => m.CountBarChart), { ssr: false, loading: ChartFallback });
export const CountLineChart = dynamic(() => import("./report-charts").then((m) => m.CountLineChart), { ssr: false, loading: ChartFallback });
export const DistributionPie = dynamic(() => import("./report-charts").then((m) => m.DistributionPie), { ssr: false, loading: ChartFallback });
