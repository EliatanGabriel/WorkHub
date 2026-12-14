"use client";

import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const COLORS = ["#2563eb","#16a34a","#f59e0b","#ef4444","#8b5cf6","#0891b2","#64748b"];
const PRIORITY_COLORS: Record<string, string> = { URGENTE: "#b91c1c", CRITICA: "#ef4444", ALTA: "#f59e0b", MEDIA: "#2563eb", BAIXA: "#64748b" };

export function CountBarChart({ title, data, dataKey = "count", nameKey = "key" }: { title: string; data: Record<string, any>[]; dataKey?: string; nameKey?: string }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  return <Card><CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader><CardContent className="h-72">{data.length === 0 ? <Empty/> : <ResponsiveContainer width="100%" height="100%"><BarChart data={data}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey={nameKey} fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Bar dataKey={dataKey} fill="#2563eb" radius={[4,4,0,0]} /></BarChart></ResponsiveContainer>}</CardContent></Card>;
}

export function CountLineChart({ title, data }: { title: string; data: { date: string; count: number }[] }) {
  return <Card><CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader><CardContent className="h-72">{data.length === 0 ? <Empty/> : <ResponsiveContainer width="100%" height="100%"><LineChart data={data}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Line type="monotone" dataKey="count" stroke="#2563eb" strokeWidth={2} /></LineChart></ResponsiveContainer>}</CardContent></Card>;
}

export function DistributionPie({ title, data }: { title: string; data: { key: string; count: number }[] }) {
  const filtered = data.filter(d => d.count > 0);
  return <Card><CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader><CardContent className="h-72">{filtered.length === 0 ? <Empty/> : <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={filtered} dataKey="count" nameKey="key" outerRadius={90} label={(p) => { const o = p as unknown as { name?: string; key?: string; value?: number; count?: number }; return `${o.name ?? o.key ?? ""}: ${o.value ?? o.count ?? 0}`; }}>{filtered.map((item,i)=><Cell key={item.key} fill={PRIORITY_COLORS[item.key] ?? COLORS[i%COLORS.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer>}</CardContent></Card>;
}

export function Empty() { return <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Sem dados para o filtro selecionado.</div>; }
