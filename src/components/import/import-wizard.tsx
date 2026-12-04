"use client";

import { useRef, useState } from "react";
import { AlertCircle, CheckCircle2, FileJson, Play, Upload, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type PreviewRow = { index: number; label: string; action: "create" | "skip"; reason?: string };
type Preview = {
  type: "projects" | "demands";
  dryRun: boolean;
  summary: { total: number; valid: number; invalid: number; duplicates: number };
  rows: PreviewRow[];
};

const SAMPLES: Record<"projects" | "demands", string> = {
  projects: JSON.stringify({
    type: "projects",
    data: [
      { name: "Novo projeto", identifier: "NOVO", description: "Descrição", category: "Produto", status: "active" },
    ],
  }, null, 2),
  demands: JSON.stringify({
    type: "demands",
    data: [
      { title: "Nova demanda", type: "TAREFA", priority: "MEDIA", status: "BACKLOG", projectId: "" },
    ],
  }, null, 2),
};

export function ImportWizard() {
  const [type, setType] = useState<"projects" | "demands">("projects");
  const [text, setText] = useState(SAMPLES.projects);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [result, setResult] = useState<{ imported: number; errors: string[] } | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function changeType(next: "projects" | "demands") {
    setType(next);
    setText(SAMPLES[next]);
    setPreview(null);
    setResult(null);
    setError(null);
  }

  async function onFile(file: File) {
    const content = await file.text();
    setText(content);
    setPreview(null);
    setResult(null);
  }

  function parsePayload(dryRun: boolean) {
    const parsed = JSON.parse(text) as unknown;
    if (Array.isArray(parsed)) return { type, data: parsed, dryRun };
    if (parsed && typeof parsed === "object") {
      const obj = parsed as { type?: unknown; data?: unknown };
      const payloadType = obj.type === "projects" || obj.type === "demands" ? obj.type : type;
      if (!Array.isArray(obj.data)) throw new Error("O JSON deve conter um array em 'data'.");
      return { type: payloadType, data: obj.data, dryRun };
    }
    throw new Error("JSON inválido. Envie um array ou um objeto { type, data }.");
  }

  async function run(dryRun: boolean) {
    setPending(true);
    setError(null);
    setResult(null);
    try {
      const payload = parsePayload(dryRun);
      const response = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await response.json()) as { error?: string; imported?: number; errors?: string[]; preview?: Preview };
      if (!response.ok) throw new Error(json.error ?? "Falha na importação");
      if (!json.preview) throw new Error("Resposta inválida do servidor");
      setPreview(json.preview);
      if (!dryRun) setResult({ imported: json.imported ?? 0, errors: json.errors ?? [] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado");
    } finally {
      setPending(false);
    }
  }

  const canCommit = preview && !preview.dryRun && preview.summary.valid > 0 && !result;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Upload className="size-4" /> 1. Selecione o tipo e os dados</CardTitle>
          <CardDescription>Importe projetos ou demandas via JSON. O preview é obrigatório antes de gravar.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Tipo de importação">
            <Button type="button" size="sm" variant={type === "projects" ? "default" : "outline"} onClick={() => changeType("projects")} aria-pressed={type === "projects"}>Projetos</Button>
            <Button type="button" size="sm" variant={type === "demands" ? "default" : "outline"} onClick={() => changeType("demands")} aria-pressed={type === "demands"}>Demandas</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => fileRef.current?.click()}><FileJson className="size-4" /> Carregar arquivo .json</Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => { const file = e.target.files?.[0]; if (file) void onFile(file); }}
              aria-label="Selecionar arquivo JSON"
            />
          </div>
          <label className="block text-sm font-medium" htmlFor="import-json">JSON</label>
          <textarea
            id="import-json"
            value={text}
            onChange={(e) => { setText(e.target.value); setPreview(null); setResult(null); setError(null); }}
            spellCheck={false}
            rows={12}
            className="w-full rounded-md border border-border/70 bg-background p-3 font-mono text-xs"
            aria-describedby="import-help"
          />
          <p id="import-help" className="text-xs text-muted-foreground">Formato aceito: <code>{`{ "type": "projects" | "demands", "data": [...] }`}</code> ou apenas o array.</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => void run(true)} disabled={pending} variant="secondary">
              <Play className="size-4" /> {pending ? "Validando..." : "Validar (dry-run)"}
            </Button>
            {canCommit && (
              <Button type="button" onClick={() => void run(false)} disabled={pending}>
                <CheckCircle2 className="size-4" /> Importar {preview.summary.valid} item(ns)
              </Button>
            )}
          </div>
          {error && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}
        </CardContent>
      </Card>

      {preview && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><CheckCircle2 className="size-4" /> 2. Preview</CardTitle>
            <CardDescription>{preview.dryRun ? "Simulação concluída. Nenhum dado foi gravado." : "Importação executada."}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2" aria-live="polite">
              <Badge variant="outline">Total: {preview.summary.total}</Badge>
              <Badge className="bg-emerald-600 text-white">Válidos: {preview.summary.valid}</Badge>
              <Badge variant="secondary">Duplicados: {preview.summary.duplicates}</Badge>
              <Badge variant={preview.summary.invalid ? "destructive" : "outline"}>Inválidos: {preview.summary.invalid}</Badge>
            </div>
            <div className="max-h-80 overflow-auto rounded-md border">
              <Table>
                <TableHeader><TableRow><TableHead className="w-12">#</TableHead><TableHead>Item</TableHead><TableHead>Ação</TableHead><TableHead>Detalhe</TableHead></TableRow></TableHeader>
                <TableBody>
                  {preview.rows.map((row) => (
                    <TableRow key={row.index}>
                      <TableCell className="tabular-nums">{row.index + 1}</TableCell>
                      <TableCell className="font-medium">{row.label}</TableCell>
                      <TableCell>{row.action === "create" ? <Badge className="bg-emerald-600 text-white">Criar</Badge> : <Badge variant="secondary">Ignorar</Badge>}</TableCell>
                      <TableCell className="text-muted-foreground">{row.reason ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {result && (
              <div role="status" className="rounded-md border border-primary/40 bg-primary/5 px-3 py-2 text-sm">
                <p className="flex items-center gap-2 font-medium"><CheckCircle2 className="size-4" /> {result.imported} item(ns) importado(s).</p>
                {result.errors.length > 0 && (
                  <ul className="mt-2 list-inside list-disc text-xs text-muted-foreground">
                    {result.errors.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                )}
              </div>
            )}
            {!result && preview.summary.invalid > 0 && (
              <p className="flex items-center gap-2 text-xs text-muted-foreground"><XCircle className="size-4" /> Itens inválidos serão ignorados mesmo ao importar.</p>
            )}
            {!result && preview.summary.valid === 0 && (
              <p className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400"><AlertCircle className="size-4" /> Nenhum item válido para importar.</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
