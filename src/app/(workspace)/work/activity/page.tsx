import { desc } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { activityLogs } from "@/lib/db/schema";
import { formatDateTime } from "@/lib/dates";

export default async function WorkActivityPage() { const logs = await db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(200); return <div className="space-y-6"><div><h1 className="text-2xl font-semibold">Atividades</h1><p className="text-sm text-muted-foreground">Histórico real de ações registradas no espaço Trabalho.</p></div><div className="space-y-2">{logs.map((log) => <article key={log.id} className="rounded-lg border bg-card p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium">{log.action} · {log.entityType}</p><span className="text-xs text-muted-foreground">{formatDateTime(log.createdAt)}</span></div><p className="mt-1 text-xs text-muted-foreground">{log.entityId ?? "—"}</p></article>)}{!logs.length && <p className="text-sm text-muted-foreground">Nenhuma atividade registrada.</p>}</div></div>; }
