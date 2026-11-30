"use client";
import { useTransition, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField, FormFooter, FormSection } from "@/components/shared/form-parts";

type ChecklistItem = { title: string; done: boolean };
type ExecutionDefaults = {
  projectVersionId?: string | null;
  testedVersion?: string | null;
  gitBranch?: string | null;
  environment?: string | null;
  platform?: string;
};

export function QaExecutionForm({
  action,
  defaultExecutedAt,
  versions = [],
  checklist = [],
  demandId = "",
  defaultValues,
}: {
  action: (fd: FormData) => Promise<void>;
  defaultExecutedAt: string;
  versions?: { id: string; name: string }[];
  checklist?: ChecklistItem[];
  demandId?: string;
  defaultValues?: ExecutionDefaults;
}) {
  const [result, setResult] = useState("NAO_EXECUTADO");
  const [platform, setPlatform] = useState(defaultValues?.platform ?? "WEB");
  const [versionId, setVersionId] = useState(defaultValues?.projectVersionId ?? "");
  const [freeVersion, setFreeVersion] = useState(defaultValues?.testedVersion ?? "");
  const [items, setItems] = useState<ChecklistItem[]>(checklist.map((i) => ({ title: i.title, done: i.done === true })));
  const [isRetest, setIsRetest] = useState(false);
  const [pending, startTransition] = useTransition();
  const testedVersion = versions.find((v) => v.id === versionId)?.name ?? freeVersion;

  function toggleItem(index: number) {
    setItems((prev) => prev.map((item, i) => i === index ? { ...item, done: !item.done } : item));
  }

  return (
    <form action={(fd) => startTransition(() => action(fd))} className="space-y-5">
      <input type="hidden" name="result" value={result} />
      <input type="hidden" name="platform" value={platform} />
      <input type="hidden" name="projectVersionId" value={versionId} />
      <input type="hidden" name="testedVersion" value={testedVersion} />
      <input type="hidden" name="demandId" value={demandId} />
      <input type="hidden" name="checklistJson" value={JSON.stringify(items)} />
      <input type="hidden" name="isRetest" value={isRetest ? "true" : "false"} />
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">Registre quando, onde e com qual resultado este caso foi executado.</div>
      <FormSection title="Quando e onde" description="Data, versão, branch e ambiente da execução.">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Data e hora" htmlFor="qa-executed-at" required>
            <Input id="qa-executed-at" type="datetime-local" name="executedAt" defaultValue={defaultExecutedAt} required />
          </FormField>
          <FormField label="Resultado" hint="Padrão: Não executado.">
            <Select value={result} onValueChange={(v) => setResult(v ?? "NAO_EXECUTADO")}><SelectTrigger aria-label="Resultado"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="APROVADO">Aprovado</SelectItem><SelectItem value="REPROVADO">Reprovado</SelectItem><SelectItem value="BLOQUEADO">Bloqueado</SelectItem><SelectItem value="NAO_EXECUTADO">Não executado</SelectItem></SelectContent></Select>
          </FormField>
          {versions.length ? (
            <FormField label="Versão testada" hint="Versão cadastrada no projeto.">
              <Select value={versionId || "__none"} onValueChange={(v) => setVersionId(v === "__none" ? "" : (v ?? ""))}>
                <SelectTrigger aria-label="Versão testada"><SelectValue placeholder="Sem versão" /></SelectTrigger>
                <SelectContent><SelectItem value="__none">Sem versão</SelectItem>{versions.map((v) => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}</SelectContent>
              </Select>
            </FormField>
          ) : (
            <FormField label="Versão testada" htmlFor="qa-tested-version" hint="Ex.: v1.0.0">
              <Input id="qa-tested-version" value={freeVersion} onChange={(e) => setFreeVersion(e.target.value)} placeholder="v1.0.0" />
            </FormField>
          )}
          <FormField label="Branch Git" htmlFor="qa-git-branch" hint="Ex.: main">
            <Input id="qa-git-branch" name="gitBranch" defaultValue={defaultValues?.gitBranch ?? ""} placeholder="main" />
          </FormField>
          <FormField label="Ambiente" htmlFor="qa-environment" hint="Ex.: homologação">
            <Input id="qa-environment" name="environment" defaultValue={defaultValues?.environment ?? ""} placeholder="homologação" />
          </FormField>
          <FormField label="Plataforma" hint="Padrão: Web.">
            <Select value={platform} onValueChange={(v) => setPlatform(v ?? "WEB")}><SelectTrigger aria-label="Plataforma"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="WEB">Web</SelectItem><SelectItem value="ANDROID">Android</SelectItem><SelectItem value="IOS">iOS</SelectItem><SelectItem value="OUTRO">Outro</SelectItem></SelectContent></Select>
          </FormField>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isRetest} onChange={(e) => setIsRetest(e.target.checked)} />Reteste de execução anterior</label>
      </FormSection>
      {items.length ? (
        <FormSection title="Checklist de aceite" description="Marque os itens validados nesta execução.">
          <div className="space-y-2">
            {items.map((item, i) => (
              <label key={`${item.title}-${i}`} className="flex items-center gap-2 rounded-md border p-2 text-sm">
                <input type="checkbox" checked={item.done} onChange={() => toggleItem(i)} aria-label={`Checklist ${item.title}`} />
                <span>{item.title}</span>
              </label>
            ))}
          </div>
        </FormSection>
      ) : null}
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
