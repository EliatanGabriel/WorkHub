import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { listNotifications, getNotificationPreferences, countUnread } from "@/modules/notifications/service";
import { markNotificationReadAction, markAllNotificationsReadAction, deleteNotificationAction, generateNotificationsAction, saveNotificationPreferencesAction } from "@/modules/notifications/actions";
import { formatDate } from "@/lib/dates";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";

export default async function NotificationsPage() {
  const [items, prefs, unread] = await Promise.all([listNotifications(), getNotificationPreferences(), countUnread()]);
  return (
    <div className="space-y-6">
      <TutorialHint
        id="notifications"
        title="Como usar Notificações"
        steps={[
          { title: "Visualizar", description: "Veja alertas de prazos e pendências com deduplicação automática." },
          { title: "Marcar como lida", description: "Clique em uma notificação para marcá-la como lida." },
          { title: "Configurar", description: "Ajuste preferências de notificação em Configurações." },
        ]}
      />
      <div><h1 className="text-2xl font-semibold tracking-tight">Notificações</h1><p className="text-sm text-muted-foreground">Alertas de prazos e pendências, com deduplicação automática.</p></div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card><CardHeader><CardTitle>Resumo</CardTitle></CardHeader><CardContent className="space-y-2"><p className="text-3xl font-semibold">{unread}</p><p className="text-sm text-muted-foreground">não lidas</p><form action={generateNotificationsAction}><Button type="submit" size="sm">Gerar notificações de prazo</Button></form><form action={markAllNotificationsReadAction}><Button type="submit" size="sm" variant="outline">Marcar todas como lidas</Button></form></CardContent></Card>
        <Card className="lg:col-span-2"><CardHeader><CardTitle>Preferências</CardTitle></CardHeader><CardContent><form action={saveNotificationPreferencesAction} className="grid gap-2 md:grid-cols-4">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="deadlines" value="true" defaultChecked={prefs.deadlines} />Prazos</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="pendingTasks" value="true" defaultChecked={prefs.pendingTasks} />Tarefas pendentes</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="projectEvents" value="true" defaultChecked={prefs.projectEvents} />Eventos de projeto</label>
          <Input name="daysAhead" type="number" min={0} max={90} defaultValue={prefs.daysAhead} aria-label="Dias de antecedência" />
          <Button type="submit" size="sm" className="md:col-span-4">Salvar preferências</Button>
        </form></CardContent></Card>
      </div>

      <Card><CardHeader><CardTitle>Lista ({items.length})</CardTitle></CardHeader><CardContent className="space-y-2">
        {items.map((item) => <div key={item.id} className={`flex flex-wrap items-start gap-3 rounded-md border p-3 ${item.isRead ? "opacity-60" : ""}`}>
          <div className="flex-1"><div className="flex flex-wrap items-center gap-2"><Badge variant={item.isRead ? "outline" : "default"}>{item.type}</Badge><span className="font-medium">{item.title}</span></div>{item.message && <p className="mt-1 text-sm text-muted-foreground">{item.message}</p>}<p className="mt-1 text-xs text-muted-foreground">{formatDate(item.createdAt)}</p></div>
          <div className="flex gap-1">{item.link && <Button variant="ghost" size="sm" render={<Link href={item.link} />}>Abrir</Button>}{!item.isRead && <form action={markNotificationReadAction.bind(null, item.id)}><Button type="submit" size="sm" variant="secondary">Ler</Button></form>}<form action={deleteNotificationAction.bind(null, item.id)}><Button type="submit" size="sm" variant="ghost">Excluir</Button></form></div>
        </div>)}
        {items.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground" role="status">Nenhuma notificação. Use “Gerar notificações de prazo” para criar alertas a partir de tarefas e demandas.</p>}
      </CardContent></Card>
    </div>
  );
}
