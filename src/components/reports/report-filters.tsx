"use client";
import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type ReportOption = { id: string; label: string };
export type ReportFilterOptions = {
  projects?: ReportOption[];
  plans?: ReportOption[];
  suites?: ReportOption[];
  cases?: ReportOption[];
  versions?: ReportOption[];
  demands?: ReportOption[];
};

const platforms = ["WEB", "ANDROID", "IOS", "OUTRO"];

export function ReportFilters({ projects = [], plans = [], suites = [], cases = [], versions = [], demands = [] }: ReportFilterOptions) {
  const router = useRouter(); const pathname = usePathname(); const sp = useSearchParams();
  const [pending, startTransition] = useTransition();
  const bugOnly = sp.get("bugOnly") === "true" || sp.get("bugOnly") === "1";

  function navigate(next: URLSearchParams) {
    startTransition(() => router.replace(next.toString() ? `${pathname}?${next.toString()}` : pathname));
  }

  function set(key: string, value: string, resetKeys: string[] = []) {
    const next = new URLSearchParams(sp.toString());
    if (!value || value === "all") next.delete(key); else next.set(key, value);
    for (const reset of resetKeys) next.delete(reset);
    navigate(next);
  }

  return (
    <div className="space-y-3" aria-busy={pending}>
      <div className="flex flex-wrap items-center gap-2">
        <Input type="date" data-testid="filter-from" defaultValue={sp.get("from") ?? ""} onChange={(e) => set("from", e.target.value ?? "")} aria-label="De" className="w-auto min-w-[140px]" />
        <Input type="date" data-testid="filter-to" defaultValue={sp.get("to") ?? ""} onChange={(e) => set("to", e.target.value ?? "")} aria-label="Até" className="w-auto min-w-[140px]" />
        <OptionSelect label="Projeto" allLabel="Todos projetos" testId="filter-project" value={sp.get("projectId") ?? ""} options={projects} onChange={(v) => set("projectId", v, ["planId", "suiteId", "caseId", "projectVersionId", "demandId"])} />
        <OptionSelect label="Plano" allLabel="Todos planos" testId="filter-plan" value={sp.get("planId") ?? ""} options={plans} onChange={(v) => set("planId", v, ["suiteId", "caseId"])} />
        <OptionSelect label="Suíte" allLabel="Todas suítes" testId="filter-suite" value={sp.get("suiteId") ?? ""} options={suites} onChange={(v) => set("suiteId", v, ["caseId"])} />
        <OptionSelect label="Caso" allLabel="Todos casos" testId="filter-case" value={sp.get("caseId") ?? ""} options={cases} onChange={(v) => set("caseId", v)} />
        <OptionSelect label="Versão" allLabel="Todas versões" testId="filter-version" value={sp.get("projectVersionId") ?? ""} options={versions} onChange={(v) => set("projectVersionId", v)} />
        <OptionSelect label="Plataforma" allLabel="Todas plataformas" testId="filter-platform" value={sp.get("platform") ?? ""} options={platforms.map((p) => ({ id: p, label: p }))} onChange={(v) => set("platform", v)} />
        <OptionSelect label="Demanda" allLabel="Todas demandas" testId="filter-demand" value={sp.get("demandId") ?? ""} options={demands} onChange={(v) => set("demandId", v)} />
        <Select value={sp.get("status") ?? "all"} onValueChange={(v) => set("status", v ?? "all")}><SelectTrigger data-testid="filter-status" className="w-auto min-w-[130px]"><SelectValue placeholder="Status" /></SelectTrigger><SelectContent><SelectItem value="all">Todos status</SelectItem>{["BACKLOG","A_FAZER","EM_ANDAMENTO","EM_REVISAO","CONCLUIDA","CANCELADA","active","paused","completed","archived"].map((s)=><SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
        <Select value={sp.get("priority") ?? "all"} onValueChange={(v) => set("priority", v ?? "all")}><SelectTrigger data-testid="filter-priority" className="w-auto min-w-[130px]"><SelectValue placeholder="Prioridade" /></SelectTrigger><SelectContent><SelectItem value="all">Todas prioridades</SelectItem>{["BAIXA","MEDIA","ALTA","CRITICA"].map((s)=><SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
        <Select value={sp.get("type") ?? "all"} onValueChange={(v) => set("type", v ?? "all")}><SelectTrigger data-testid="filter-type" className="w-auto min-w-[110px]"><SelectValue placeholder="Tipo" /></SelectTrigger><SelectContent><SelectItem value="all">Todos tipos</SelectItem>{["BUG","MELHORIA","IMPLEMENTACAO","TAREFA"].map((s)=><SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
      </div>
      <div className="flex gap-2">
        <Button type="button" variant={bugOnly ? "default" : "outline"} data-testid="filter-bug-only" aria-pressed={bugOnly} onClick={() => set("bugOnly", bugOnly ? "" : "true")}>Somente bugs</Button>
        <Button variant="outline" data-testid="filter-clear" onClick={() => navigate(new URLSearchParams())}>Limpar</Button>
      </div>
    </div>
  );
}

function OptionSelect({ label, allLabel, testId, value, options, onChange }: {
  label: string;
  allLabel: string;
  testId: string;
  value: string;
  options: ReportOption[];
  onChange: (value: string) => void;
}) {
  const selected = value && options.some((o) => o.id === value) ? value : "all";
  return (
    <Select value={selected} onValueChange={(v) => onChange(v ?? "all")}>
      <SelectTrigger data-testid={testId} className="w-auto min-w-[130px]"><SelectValue placeholder={label} /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{allLabel}</SelectItem>
        {options.map((o) => <SelectItem key={o.id} value={o.id}>{o.label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
