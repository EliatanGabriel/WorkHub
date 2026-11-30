"use client";
import { useTransition, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField, FormFooter, FormSection } from "@/components/shared/form-parts";

export function QaRunForm({ action, suites, versions }: {
  action: (fd: FormData) => Promise<unknown>;
  suites: { id: string; name: string }[];
  versions: { id: string; name: string }[];
}) {
  const [suiteId, setSuiteId] = useState("");
  const [versionId, setVersionId] = useState("");
  const [freeVersion, setFreeVersion] = useState("");
  const [platform, setPlatform] = useState("WEB");
  const [pending, startTransition] = useTransition();
  const testedVersion = versions.find((v) => v.id === versionId)?.name ?? freeVersion;

  return (
    <form action={(fd) => startTransition(() => { void action(fd); })} className="space-y-5">
      <input type="hidden" name="suiteId" value={suiteId} />
      <input type="hidden" name="projectVersionId" value={versionId} />
      <input type="hidden" name="testedVersion" value={testedVersion} />
      <input type="hidden" name="platform" value={platform} />
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">
        Criará uma execução para cada caso ativo do plano{suiteId ? " e da suíte selecionada" : ""}, com os mesmos metadados.
      </div>
      <FormSection title="Execução em lote" description="Identifique esta rodada e escolha o escopo.">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Nome da rodada" htmlFor="qa-run-name" hint="Opcional; gerado automaticamente se vazio.">
            <Input id="qa-run-name" name="name" placeholder="Regressão v1.0.0" />
          </FormField>
          <FormField label="Suíte" hint="Opcional;sem suíte executa todos os casos do plano.">
            <Select value={suiteId || "__all"} onValueChange={(v) => setSuiteId(v === "__all" ? "" : (v ?? ""))}>
              <SelectTrigger aria-label="Suíte"><SelectValue placeholder="Todas as suítes" /></SelectTrigger>
              <SelectContent><SelectItem value="__all">Todos os casos do plano</SelectItem>{suites.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
            </Select>
          </FormField>
          {versions.length ? (
            <FormField label="Versão do projeto" hint="Versão cadastrada no projeto.">
              <Select value={versionId || "__none"} onValueChange={(v) => setVersionId(v === "__none" ? "" : (v ?? ""))}>
                <SelectTrigger aria-label="Versão do projeto"><SelectValue placeholder="Sem versão" /></SelectTrigger>
                <SelectContent><SelectItem value="__none">Sem versão</SelectItem>{versions.map((v) => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}</SelectContent>
              </Select>
            </FormField>
          ) : (
            <FormField label="Versão testada" htmlFor="qa-run-version" hint="Texto livre; cadastre versões no projeto para selecionar.">
              <Input id="qa-run-version" value={freeVersion} onChange={(e) => setFreeVersion(e.target.value)} placeholder="v1.0.0" />
            </FormField>
          )}
          <FormField label="Branch Git" htmlFor="qa-run-branch" hint="Ex.: main">
            <Input id="qa-run-branch" name="gitBranch" placeholder="main" />
          </FormField>
          <FormField label="Ambiente" htmlFor="qa-run-environment" hint="Ex.: homologação">
            <Input id="qa-run-environment" name="environment" placeholder="homologação" />
          </FormField>
          <FormField label="Plataforma" hint="Padrão: Web.">
            <Select value={platform} onValueChange={(v) => setPlatform(v ?? "WEB")}>
              <SelectTrigger aria-label="Plataforma"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="WEB">Web</SelectItem><SelectItem value="ANDROID">Android</SelectItem><SelectItem value="IOS">iOS</SelectItem><SelectItem value="OUTRO">Outro</SelectItem></SelectContent>
            </Select>
          </FormField>
        </div>
      </FormSection>
      <FormFooter cancelHref="/qa/plans">
        <Button type="submit" data-testid="qa-run-submit" disabled={pending}>{pending ? "Executando..." : "Executar lote"}</Button>
      </FormFooter>
    </form>
  );
}
