import Link from "next/link";
import { Mail, Radio, Send, Webhook } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listNotifications, getNotificationPreferences, countUnread, listNotificationDeliveries } from "@/modules/notifications/service";
import { markNotificationReadAction, markAllNotificationsReadAction, deleteNotificationAction, generateNotificationsAction, saveNotificationPreferencesAction, retryNotificationDeliveryAction } from "@/modules/notifications/actions";
import { formatDateTime } from "@/lib/dates";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";

const STATUS_STYLES: Record<string, string> = {
  SENT: "bg-emerald-600 text-white",
  FAILED: "bg-destructive text-white",
  SKIPPED: "bg-muted text-muted-foreground",
  PENDING: "bg-amber-500 text-white",
};

export default async function NotificationsPage() {
  const [items, prefs, unread, deliveries] = await Promise.all([
    listNotifications(),
    getNotificationPreferences(),
    countUnread(),
    listNotificationDeliveries(40).catch(() => []),
  ]);
  return (
    <div className="space-y-6">
      <TutorialHint
        id="notifications"
        title="Como usar Notificações"
        steps={[
          { title: "Visualizar", description: "Veja alertas de prazos e pendências com deduplicação automática." },
          { title: "Canais", description: "Ative e-mail, webhook ou push para receber alertas fora do app." },
          { title: "Histórico", description: "Acompanhe cada tentativa de entrega e reenvie falhas." },
        ]}
      />
      <div><h1 className="text-2xl font-semibold tracking-tight">Notificações</h1><p className="text-sm text-muted-foreground">Alertas in-app e por canais externos, com histórico de entrega.</p></div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card><CardHeader><CardTitle>Resumo</CardTitle></CardHeader><CardContent className="space-y-2"><p className="text-3xl font-semibold">{unread}</p><p className="text-sm text-muted-foreground">não lidas</p><form action={generateNotificationsAction}><Button type="submit" size="sm">Gerar notificações de prazo</Button></form><form action={markAllNotificationsReadAction}><Button type="submit" size="sm" variant="outline">Marcar todas como lidas</Button></form></CardContent></Card>
        <Card className="lg:col-span-2"><CardHeader><CardTitle>Preferências</CardTitle></CardHeader><CardContent><form action={saveNotificationPreferencesAction} className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="deadlines" value="true" defaultChecked={prefs.deadlines} />Prazos</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="pendingTasks" value="true" defaultChecked={prefs.pendingTasks} />Tarefas pendentes</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="projectEvents" value="true" defaultChecked={prefs.projectEvents} />Eventos de projeto</label>
            <label className="flex items-center gap-2 text-sm">Dias de antecedência <Input name="daysAhead" type="number" min={0} max={90} defaultValue={prefs.daysAhead} aria-label="Dias de antecedência" className="w-20" /></label>
          </div>
          <fieldset className="space-y-3 rounded-md border p-3">
            <legend className="px-1 text-sm font-medium">Canais externos</legend>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="emailEnabled" value="true" defaultChecked={prefs.emailEnabled} /><Mail className="size-4" />E-mail</label>
            <Input name="emailTo" type="email" placeholder="destino@exemplo.com" defaultValue={prefs.emailTo ?? ""} aria-label="E-mail de destino" />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="webhookEnabled" value="true" defaultChecked={prefs.webhookEnabled} /><Webhook className="size-4" />Webhook</label>
            <Input name="webhookUrl" type="url" placeholder="https://hooks.exemplo.com/workhub" defaultValue={prefs.webhookUrl ?? ""} aria-label="URL do webhook" />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="pushEnabled" value="true" defaultChecked={prefs.pushEnabled} /><Radio className="size-4" />Push (PUSH_WEBHOOK_URL)</label>
          </fieldset>
          <Button type="submit" size="sm">Salvar preferências</Button>
        </form></CardContent></Card>
      </div>

      <Card><CardHeader><CardTitle>Lista ({items.length})</CardTitle></CardHeader><CardContent className="space-y-2">
        {items.map((item) => <div key={item.id} className={`flex flex-wrap items-start gap-3 rounded-md border p-3 ${item.isRead ? "opacity-60" : ""}`}>
          <div className="flex-1"><div className="flex flex-wrap items-center gap-2"><Badge variant={item.isRead ? "outline" : "default"}>{item.type}</Badge><span className="font-medium">{item.title}</span></div>{item.message && <p className="mt-1 text-sm text-muted-foreground">{item.message}</p>}<p className="mt-1 text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</p></div>
          <div className="flex gap-1">{item.link && <Button variant="ghost" size="sm" render={<Link href={item.link} />}>Abrir</Button>}{!item.isRead && <form action={markNotificationReadAction.bind(null, item.id)}><Button type="submit" size="sm" variant="secondary">Ler</Button></form>}<form action={deleteNotificationAction.bind(null, item.id)}><Button type="submit" size="sm" variant="ghost">Excluir</Button></form></div>
        </div>)}
        {items.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground" role="status">Nenhuma notificação. Use “Gerar notificações de prazo” para criar alertas a partir de tarefas e demandas.</p>}
      </CardContent></Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Send className="size-4" /> Histórico de entregas</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Notificação</TableHead><TableHead>Canal</TableHead><TableHead>Destino</TableHead><TableHead>Status</TableHead><TableHead>Quando</TableHead><TableHead>Ações</TableHead></TableRow></TableHeader>
            <TableBody>
              {deliveries.map(({ delivery, notificationTitle }) => (
                <TableRow key={delivery.id}>
                  <TableCell className="max-w-[220px] truncate">{notificationTitle ?? "—"}</TableCell>
                  <TableCell><Badge variant="outline">{delivery.channel}</Badge></TableCell>
                  <TableCell className="max-w-[200px] truncate text-muted-foreground">{delivery.target ?? "—"}</TableCell>
                  <TableCell><Badge className={STATUS_STYLES[delivery.status] ?? ""}>{delivery.status}</Badge>{delivery.error && <span className="ml-2 text-xs text-muted-foreground">{delivery.error}</span>}</TableCell>
                  <TableCell className="text-muted-foreground">{delivery.attemptedAt ? formatDateTime(delivery.attemptedAt) : "—"}</TableCell>
                  <TableCell><form action={retryNotificationDeliveryAction.bind(null, delivery.id)}><Button type="submit" size="sm" variant="outline">Reenviar</Button></form></TableCell>
                </TableRow>
              ))}
              {deliveries.length === 0 && <TableRow><TableCell colSpan={6} className="py-6 text-center text-muted-foreground">Nenhuma entrega externa registrada. Ative um canal nas preferências.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
