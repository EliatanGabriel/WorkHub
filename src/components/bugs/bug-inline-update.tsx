"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { setBugPriorityAction, updateBugAction } from "@/modules/bugs/actions";
import { BUG_PRIORITY_LABELS } from "@/lib/bugs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SEVERITY_LABELS, STATUS_LABELS } from "@/components/bugs/bug-badges";
import { cn } from "@/lib/utils";

interface BugInlineUpdateProps {
  demand: {
    id: string;
    severity: string | null;
    status: string;
    versionId: string | null;
    resolutionNotes: string | null;
    priority?: string | null;
  };
  releases: { version: { id: string; name: string } }[];
}

export function BugInlineUpdate({ demand, releases }: BugInlineUpdateProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);

    startTransition(async () => {
      try {
        await updateBugAction(demand.id, formData);
        setOpen(false);
        router.refresh();
      } catch {
        setError("Não foi possível salvar as alterações.");
      }
    });
  }

  async function changePriority(value: string) {
    await setBugPriorityAction(demand.id, value);
    router.refresh();
  }

  return (
    <div className="relative inline-block text-left">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-7 gap-1 px-2 text-xs text-muted-foreground"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
        Atualizar
      </Button>

      {open && (
        <form
          onSubmit={handleSubmit}
          className="absolute right-0 z-20 mt-1 grid w-64 gap-1.5 rounded-lg border border-border/60 bg-card p-2 text-left shadow-md"
        >
          <label className="text-[10px] text-muted-foreground">
            Severidade
            <select
              name="severity"
              defaultValue={demand.severity ?? "MEDIUM"}
              className="mt-0.5 h-8 w-full rounded-md border bg-background px-2 text-xs"
            >
              {Object.entries(SEVERITY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </label>

          <label className="text-[10px] text-muted-foreground">
            Prioridade
            <select
              name="priority"
              value={demand.priority ?? "MEDIA"}
              onChange={(event) => { void changePriority(event.target.value); }}
              className="mt-0.5 h-8 w-full rounded-md border bg-background px-2 text-xs"
            >
              {Object.entries(BUG_PRIORITY_LABELS).filter(([key]) => key === "URGENTE" || key === "ALTA" || key === "MEDIA" || key === "BAIXA").map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </label>

          <label className="text-[10px] text-muted-foreground">
            Status
            <select
              name="status"
              defaultValue={demand.status}
              className="mt-0.5 h-8 w-full rounded-md border bg-background px-2 text-xs"
            >
              {Object.entries(STATUS_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </label>

          <label className="text-[10px] text-muted-foreground">
            Versão
            <select
              name="versionId"
              defaultValue={demand.versionId ?? ""}
              className="mt-0.5 h-8 w-full rounded-md border bg-background px-2 text-xs"
            >
              <option value="">Sem versão</option>
              {releases.map((release) => (
                <option key={release.version.id} value={release.version.id}>{release.version.name}</option>
              ))}
            </select>
          </label>

          <Input
            name="resolutionNotes"
            placeholder="Notas de resolução"
            defaultValue={demand.resolutionNotes ?? ""}
            className="h-8 text-xs"
          />

          {error && <p className="text-[10px] text-destructive">{error}</p>}

          <Button type="submit" size="sm" className="h-8" disabled={isPending}>
            {isPending ? "Salvando..." : "Salvar"}
          </Button>
        </form>
      )}
    </div>
  );
}
