"use client";

import dynamic from "next/dynamic";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

function ChartFallback() {
  return (
    <Card aria-hidden>
      <CardHeader>
        <div className="h-4 w-40 animate-pulse rounded bg-muted" />
      </CardHeader>
      <CardContent className="h-72">
        <div className="flex h-full items-end gap-2 px-2 pb-4">
          {[42, 68, 54, 82, 60, 74, 48, 88, 64, 56, 78, 70].map((height, index) => (
            <div key={index} className="flex-1 animate-pulse rounded-t-md bg-muted/60" style={{ height: `${height}%` }} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export const CountBarChart = dynamic(() => import("./report-charts").then((m) => m.CountBarChart), { ssr: false, loading: ChartFallback });
export const CountLineChart = dynamic(() => import("./report-charts").then((m) => m.CountLineChart), { ssr: false, loading: ChartFallback });
export const DistributionPie = dynamic(() => import("./report-charts").then((m) => m.DistributionPie), { ssr: false, loading: ChartFallback });
