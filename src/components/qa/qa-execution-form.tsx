"use client";
import { useTransition, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField, FormFooter, FormSection } from "@/components/shared/form-parts";

export function QaExecutionForm({ action, defaultExecutedAt }: { action: (fd: FormData) => Promise<void>; defaultExecutedAt: string }) {
  const [result, setResult] = useState("NAO_EXECUTADO");
  const [platform, setPlatform] = useState("WEB");
  const [pending, startTransition] = useTransition();
  return (
    <form action={(fd) => startTransition(() => action(fd))} className="space-y-5">
      <input type="hidden" name="result" value={result} />
      <input type="hidden" name="platform" value={platform} />
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">Registre quando, onde e com qual resultado este caso foi executado.</div>
      <FormSection title="Quando e onde" description="Data, versão, branch e ambiente da execução.">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Data e hora" htmlFor="qa-executed-at" required>
            <Input id="qa-executed-at" type="datetime-local" name="executedAt" defaultValue={defaultExecutedAt} required />
          </FormField>
          <FormField label="Resultado" hint="Padrão: Não executado.">
            <Select value={result} onValueChange={(v) => setResult(v ?? "NAO_EXECUTADO")}><SelectTrigger aria-label="Resultado"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="APROVADO">Aprovado</SelectItem><SelectItem value="REPROVADO">Reprovado</SelectItem><SelectItem value="BLOQUEADO">Bloqueado</SelectItem><SelectItem value="NAO_EXECUTADO">Não executado</SelectItem></SelectContent></Select>
          </FormField>
          <FormField label="Versão testada" htmlFor="qa-tested-version" hint="Ex.: v1.0.0">
            <Input id="qa-tested-version" name="testedVersion" placeholder="v1.0.0" />
          </FormField>
          <FormField label="Branch Git" htmlFor="qa-git-branch" hint="Ex.: main">
            <Input id="qa-git-branch" name="gitBranch" placeholder="main" />
          </FormField>
          <FormField label="Ambiente" htmlFor="qa-environment" hint="Ex.: homologação">
            <Input id="qa-environment" name="environment" placeholder="homologação" />
          </FormField>
          <FormField label="Plataforma" hint="Padrão: Web.">
            <Select value={platform} onValueChange={(v) => setPlatform(v ?? "WEB")}><SelectTrigger aria-label="Plataforma"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="WEB">Web</SelectItem><SelectItem value="ANDROID">Android</SelectItem><SelectItem value="IOS">iOS</SelectItem><SelectItem value="OUTRO">Outro</SelectItem></SelectContent></Select>
          </FormField>
        </div>
      </FormSection>
      <FormSection title="Evidências escritas" description="Observações ficam anexadas ao resultado da execução.">
        <FormField label="Observações" htmlFor="qa-observations" hint="O que aconteceu, incluindo mensagens de erro e passos que falharam.">
          <Textarea id="qa-observations" name="observations" placeholder="Descreva o resultado observado..." />
        </FormField>
      </FormSection>
      <FormFooter cancelHref="/qa">
        <Button type="submit" data-testid="qa-submit" disabled={pending}>{pending ? "Salvando..." : "Registrar execução"}</Button>
      </FormFooter>
    </form>
  );
}
