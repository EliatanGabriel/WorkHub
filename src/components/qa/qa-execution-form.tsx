"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function QaExecutionForm({ action, defaultExecutedAt }: { action: (fd: FormData) => Promise<void>; defaultExecutedAt: string }) {
  const [result, setResult] = useState("NAO_EXECUTADO");
  const [platform, setPlatform] = useState("WEB");
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="result" value={result} />
      <input type="hidden" name="platform" value={platform} />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2"><Label>Data e hora</Label><Input type="datetime-local" name="executedAt" defaultValue={defaultExecutedAt} required /></div>
        <div className="space-y-2"><Label>Resultado</Label><Select value={result} onValueChange={(v) => setResult(v ?? "NAO_EXECUTADO")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="APROVADO">Aprovado</SelectItem><SelectItem value="REPROVADO">Reprovado</SelectItem><SelectItem value="BLOQUEADO">Bloqueado</SelectItem><SelectItem value="NAO_EXECUTADO">Não executado</SelectItem></SelectContent></Select></div>
        <div className="space-y-2"><Label>Versão testada</Label><Input name="testedVersion" /></div>
        <div className="space-y-2"><Label>Branch Git</Label><Input name="gitBranch" /></div>
        <div className="space-y-2"><Label>Ambiente</Label><Input name="environment" /></div>
        <div className="space-y-2"><Label>Plataforma</Label><Select value={platform} onValueChange={(v) => setPlatform(v ?? "WEB")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="WEB">Web</SelectItem><SelectItem value="ANDROID">Android</SelectItem><SelectItem value="IOS">iOS</SelectItem><SelectItem value="OUTRO">Outro</SelectItem></SelectContent></Select></div>
      </div>
      <div className="space-y-2"><Label>Observações</Label><Textarea name="observations" /></div>
      <Button type="submit" data-testid="qa-submit">Registrar execução</Button>
    </form>
  );
}
