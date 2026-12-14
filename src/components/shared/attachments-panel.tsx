"use client";

import { useRef, useTransition } from "react";
import { Paperclip, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { AttachmentEntityType } from "@/lib/db/schema";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete";

type Attachment = { id: string; originalName: string; size: number; storagePath: string; mimeType: string; createdAt: Date | string };

function fmtSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AttachmentsPanel({
  entityType,
  entityId,
  attachments,
  uploadAction,
  deleteAction,
}: {
  entityType: AttachmentEntityType;
  entityId: string;
  attachments: Attachment[];
  uploadAction: (entityType: AttachmentEntityType, entityId: string, formData: FormData) => Promise<{ error?: string; ok?: boolean }>;
  deleteAction: (entityType: AttachmentEntityType, entityId: string, attachmentId: string) => Promise<void>;
}) {
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <Card>
      <CardHeader><CardTitle className="text-base flex items-center gap-2"><Paperclip className="size-4" />Anexos</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <form
          action={(fd) => {
            startTransition(async () => {
              const res = await uploadAction(entityType, entityId, fd);
              if (res?.error) toast.error(res.error);
              else { toast.success("Arquivo enviado"); if (inputRef.current) inputRef.current.value = ""; }
            });
          }}
          className="flex gap-2"
        >
          <Input ref={inputRef} type="file" name="file" data-testid="attachment-input" required />
          <Button type="submit" size="sm" data-testid="attachment-upload" disabled={pending}><Upload className="size-4" />Enviar</Button>
        </form>
        <div className="space-y-2">
          {attachments.map((a) => (
            <div key={a.id} className="flex items-center gap-2 text-sm border rounded-md px-3 py-2">
              <a href={`/api/files/${a.storagePath.split("/").map(encodeURIComponent).join("/")}`} target="_blank" className="flex-1 truncate hover:underline">{a.originalName}</a>
              <span className="text-xs text-muted-foreground">{fmtSize(a.size)}</span>
              <ConfirmDeleteButton
                title="Excluir anexo?"
                itemLabel={a.originalName}
                size="icon"
                disabled={pending}
                ariaLabel={`Excluir anexo ${a.originalName}`}
                onConfirm={async () => {
                  try {
                    await deleteAction(entityType, entityId, a.id);
                    toast.success("Anexo removido");
                  } catch {
                    toast.error("Falha ao excluir o anexo.");
                    throw new Error("delete failed");
                  }
                }}
              />
            </div>
          ))}
          {attachments.length === 0 && <p className="text-xs text-muted-foreground">Nenhum anexo.</p>}
        </div>
      </CardContent>
    </Card>
  );
}
