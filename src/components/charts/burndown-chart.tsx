"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

interface BurndownData {
  date: string;
  remaining: number;
  ideal: number;
}

interface BurndownChartProps {
  data: BurndownData[];
  title?: string;
}

export function BurndownChart({ data, title = "Burndown Chart" }: BurndownChartProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="h-72">
        {data.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            Sem dados para o período selecionado.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis dataKey="date" className="text-xs" />
              <YAxis className="text-xs" />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--card)",
                  border: "1px solid var(--border)",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              />
              <Legend />
              <Line type="monotone" dataKey="remaining" stroke="oklch(0.5 0.2 264)" strokeWidth={2} name="Restante" dot={false} />
              <Line type="monotone" dataKey="ideal" stroke="oklch(0.7 0.1 184)" strokeWidth={2} strokeDasharray="5 5" name="Ideal" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

interface VelocityData {
  sprint: string;
  completed: number;
  committed: number;
}

interface VelocityChartProps {
  data: VelocityData[];
  title?: string;
}

export function VelocityChart({ data, title = "Velocity" }: VelocityChartProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="h-72">
        {data.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            Sem dados de sprint.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis dataKey="sprint" className="text-xs" />
              <YAxis className="text-xs" />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--card)",
                  border: "1px solid var(--border)",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              />
              <Legend />
              <Line type="monotone" dataKey="completed" stroke="oklch(0.5 0.2 264)" strokeWidth={2} name="Concluído" />
              <Line type="monotone" dataKey="committed" stroke="oklch(0.7 0.1 184)" strokeWidth={2} strokeDasharray="5 5" name="Comprometido" />
            </LineChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
