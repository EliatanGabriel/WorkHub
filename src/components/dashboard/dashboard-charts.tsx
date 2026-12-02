"use client";

import { useSyncExternalStore } from "react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type FlowPoint = { date: string; label: string; created: number; completed: number };
export type OpenItem = { key: string; label: string; count: number; href: string };

const CHART_HEIGHT = 220;
const PRIMARY = "var(--primary)";
const CREATED = "var(--chart-3)";

const tooltipStyle = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  boxShadow: "0 4px 16px rgb(0 0 0 / 0.08)",
  fontSize: 12,
  padding: "6px 10px",
  color: "var(--card-foreground)",
};

const axisTick = { fontSize: 11, fill: "var(--muted-foreground)" };

const subscribe = () => () => {};

function useMounted() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}

function ChartSkeleton() {
  return (
    <div className="flex h-full w-full items-end gap-2 px-2 pb-4" aria-hidden>
      {[38, 62, 45, 80, 55, 70, 48, 85, 60, 52, 74, 66, 90, 58].map((height, index) => (
        <div key={index} className="flex-1 animate-pulse rounded-t-md bg-muted/60" style={{ height: `${height}%` }} />
      ))}
    </div>
  );
}

function ChartEmpty({ title, description, icon: Icon }: { title: string; description: string; icon: typeof BarChart3 }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1.5 text-center">
      <div className="flex size-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-4" />
      </div>
      <p className="text-sm font-medium">{title}</p>
      <p className="max-w-[240px] text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

export function TaskFlowChart({ data, hasData }: { data: FlowPoint[]; hasData: boolean }) {
  const mounted = useMounted();

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 pb-2">
        <div className="space-y-0.5">
          <CardTitle className="text-base">Fluxo de tarefas</CardTitle>
          <p className="text-xs text-muted-foreground">Criadas e concluídas nos últimos 14 dias</p>
        </div>
        <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ backgroundColor: CREATED }} />
            Criadas
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ backgroundColor: PRIMARY }} />
            Concluídas
          </span>
        </div>
      </CardHeader>
      <CardContent className="pt-1" style={{ height: CHART_HEIGHT }}>
        {!hasData ? (
          <ChartEmpty
            icon={TrendingUp}
            title="Sem movimentação recente"
            description="Crie ou conclua tarefas para acompanhar seu fluxo de produtividade."
          />
        ) : !mounted ? (
          <ChartSkeleton />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 4, left: -22, bottom: 0 }} barGap={2}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={axisTick}
                interval="preserveStartEnd"
                minTickGap={16}
              />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={axisTick} width={30} />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                labelFormatter={(label) => `Dia ${label}`}
                formatter={(value, name) => [Number(value), name === "created" ? "Criadas" : "Concluídas"]}
              />
              <Bar dataKey="created" name="created" fill={CREATED} radius={[3, 3, 0, 0]} maxBarSize={14} />
              <Bar dataKey="completed" name="completed" fill={PRIMARY} radius={[3, 3, 0, 0]} maxBarSize={14} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export function WorkMixChart({ data, hasData }: { data: OpenItem[]; hasData: boolean }) {
  const mounted = useMounted();
  const filtered = data.filter((item) => item.count > 0);

  return (
    <Card>
      <CardHeader className="space-y-0.5 pb-2">
        <CardTitle className="text-base">Itens em aberto</CardTitle>
        <p className="text-xs text-muted-foreground">Distribuição do trabalho por categoria</p>
      </CardHeader>
      <CardContent className="pt-1" style={{ height: CHART_HEIGHT }}>
        {!hasData ? (
          <ChartEmpty
            icon={BarChart3}
            title="Nada em aberto"
            description="Quando houver projetos, demandas ou tarefas pendentes, eles aparecerão aqui."
          />
        ) : !mounted ? (
          <div className="flex h-full items-center">
            <div className="h-3/4 w-full animate-pulse rounded-lg bg-muted/60" aria-hidden />
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={filtered}
              layout="vertical"
              margin={{ top: 4, right: 28, left: 0, bottom: 4 }}
              barCategoryGap={10}
            >
              <XAxis type="number" hide allowDecimals={false} domain={[0, "dataMax + 1"]} />
              <YAxis
                type="category"
                dataKey="label"
                width={76}
                tickLine={false}
                axisLine={false}
                tick={axisTick}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                formatter={(value) => [Number(value), "Em aberto"]}
              />
              <Bar dataKey="count" name="count" radius={[0, 6, 6, 0]} maxBarSize={18}>
                {filtered.map((item, index) => (
                  <Cell key={item.key} fill={`var(--chart-${(index % 5) + 1})`} />
                ))}
                <LabelList dataKey="count" position="right" style={{ fontSize: 11, fontWeight: 500, fill: "var(--foreground)" }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
