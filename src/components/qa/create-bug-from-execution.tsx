"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function CreateBugFromExecution({ executionId, defaultTitle, defaultDescription, canCreate, existingDemandId, action }: {
  executionId: string;
  defaultTitle: string;
  defaultDescription: string;
  canCreate: boolean;
  existingDemandId?: string | null;
  action: (id: string, fd: FormData) => Promise<{ error?: string; demandId?: string; duplicate?: boolean }>;
}) {
  const [open, setOpen] = useState(false);
  const [priority, setPriority] = useState("ALTA");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  if (existingDemandId) return <div className="text-sm"><span className="text-muted-foreground">Bug vinculado: </span><a className="underline" href={`/demands/${existingDemandId}`}>{existingDemandId}</a></div>;
  if (!canCreate) return <p className="text-sm text-muted-foreground">Disponível apenas para execuções reprovadas sem bug vinculado.</p>;
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Gerar BUG</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {!open ? <Button onClick={() => setOpen(true)}>Criar demanda BUG</Button> : (
          <form action={(fd) => startTransition(async () => {
            const res = await action(executionId, fd);
            if (res?.error) { toast.error(res.error); return; }
            toast.success(res?.duplicate ? "Bug já existente para esta execução" : "Bug criado");
            if (res?.demandId) router.push(`/demands/${res.demandId}`);
          })} className="space-y-3">
            <div className="space-y-1"><Label>Título</Label><Input name="title" defaultValue={defaultTitle} required /></div>
            <div className="space-y-1"><Label>Descrição</Label><Textarea name="description" defaultValue={defaultDescription} /></div>
            <input type="hidden" name="priority" value={priority} />
            <div className="space-y-1"><Label>Prioridade</Label><Select value={priority} onValueChange={(v) => setPriority(v ?? "ALTA")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="BAIXA">Baixa</SelectItem><SelectItem value="MEDIA">Média</SelectItem><SelectItem value="ALTA">Alta</SelectItem><SelectItem value="CRITICA">Crítica</SelectItem></SelectContent></Select></div>
            <div className="flex gap-2"><Button type="submit" disabled={pending}>Confirmar criação</Button><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button></div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
