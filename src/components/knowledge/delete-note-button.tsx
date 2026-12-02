"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Delete with confirmation; archiving is separate (not confused with delete). */
export function DeleteNoteButton({ action, label = "Excluir" }: { action: () => Promise<void>; label?: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <form
      action={() => {
        if (typeof window !== "undefined" && !window.confirm("Excluir esta nota permanentemente? Esta ação não pode ser desfeita.")) return;
        startTransition(() => action());
      }}
    >
      <Button type="submit" variant="destructive" size="sm" disabled={pending} aria-label="Excluir nota">
        <Trash2 className="size-4" /> {label}
      </Button>
    </form>
  );
}
