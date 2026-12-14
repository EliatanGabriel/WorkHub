"use client";
import { CheckSquare, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDeleteForm } from "@/components/shared/confirm-delete";
import { addReleaseChecklistAction, toggleReleaseChecklistAction, deleteReleaseChecklistAction } from "@/modules/releases/actions";

export type ChecklistItem = { id: string; title: string; done: boolean; position: number };

export function ReleaseChecklist({ versionId, items }: { versionId: string; items: ChecklistItem[] }) {
  const done = items.filter((i) => i.done).length;
  const total = items.length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-medium"><CheckSquare className="size-4" /> Checklist <span className="text-xs text-muted-foreground">({done}/{total})</span></p>
        {total > 0 && <span className="text-xs tabular-nums text-muted-foreground">{pct}%</span>}
      </div>
      {total > 0 && <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} /></div>}

      {items.length === 0 ? (
        <EmptyState icon="empty" title="Nenhum checklist" description="Adicione itens para acompanhar o progresso da entrega." className="py-6" />
      ) : (
        <ul className="space-y-1.5">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-2 text-sm">
              <form action={toggleReleaseChecklistAction.bind(null, item.id, !item.done)}>
                <button type="submit" className="shrink-0 text-muted-foreground hover:text-foreground" aria-label={`Alternar ${item.title}`}>
                  {item.done ? <CheckSquare className="size-4 text-primary" /> : <Square className="size-4" />}
                </button>
              </form>
              <span className={`flex-1 ${item.done ? "text-muted-foreground line-through" : ""}`}>{item.title}</span>
              <ConfirmDeleteForm action={deleteReleaseChecklistAction.bind(null, item.id)} title="Remover item?" itemLabel={item.title} confirmLabel="Remover" variant="ghost" size="sm" className="h-7 px-1.5 text-muted-foreground" ariaLabel="Remover item" triggerLabel={<X className="size-3.5" />} />
            </li>
          ))}
        </ul>
      )}

      <form action={addReleaseChecklistAction} className="flex gap-2">
        <input type="hidden" name="versionId" value={versionId} />
        <Input name="title" placeholder="Novo item" required className="h-8 text-xs" />
        <Button type="submit" size="sm" variant="outline" className="h-8">Adicionar</Button>
      </form>
    </div>
  );
}
