"use client";

import { Trash2 } from "lucide-react";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete";

/** Delete with confirmation; archiving is separate (not confused with delete). */
export function DeleteIdeaButton({ action, label = "Excluir" }: { action: () => Promise<void>; label?: string }) {
  return (
    <ConfirmDeleteButton
      title="Excluir ideia?"
      description="Esta ação não pode ser desfeita."
      variant="destructive"
      size="sm"
      ariaLabel="Excluir ideia"
      onConfirm={() => action()}
    >
      <Trash2 className="size-4" /> {label}
    </ConfirmDeleteButton>
  );
}
