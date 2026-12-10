"use client";

import dynamic from "next/dynamic";
import type { BugPoint } from "./analytics-charts";

export const BugsEvolutionChart = dynamic(
  () => import("./analytics-charts").then((mod) => mod.BugsEvolutionChart),
  { ssr: false, loading: () => <div className="h-full w-full animate-pulse rounded-lg bg-muted/40" aria-hidden /> },
);

export type { BugPoint };
