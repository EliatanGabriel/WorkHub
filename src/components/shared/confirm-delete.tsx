"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type CommonProps = {
  /** Título do diálogo, ex.: "Excluir projeto?" */
  title: string;
  /** Nome do registro afetado, exibido em destaque na descrição. */
  itemLabel?: string;
  /** Descrição adicional (consequências da exclusão). */
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  className?: string;
};

function defaultDescription(itemLabel?: string, description?: string) {
  return (
    <>
      {itemLabel ? (
        <>
          <span className="font-medium text-foreground">&ldquo;{itemLabel}&rdquo;</span> será removido permanentemente.{" "}
        </>
      ) : null}
      {description ?? "Esta ação não pode ser desfeita."}
    </>
  );
}

type ConfirmDeleteButtonProps = CommonProps & {
  onConfirm: () => void | Promise<void>;
  disabled?: boolean;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
  ariaLabel?: string;
  children?: ReactNode;
};

/** Botão destrutivo com confirmação em diálogo (para exclusões via callback). */
export function ConfirmDeleteButton({
  title,
  itemLabel,
  description,
  confirmLabel = "Excluir",
  cancelLabel = "Cancelar",
  onConfirm,
  disabled,
  variant = "ghost",
  size = "icon-sm",
  className,
  ariaLabel,
  children,
}: ConfirmDeleteButtonProps) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!pending) setOpen(v); }}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant={variant}
            size={size}
            disabled={disabled}
            aria-label={ariaLabel}
            className={cn(variant === "ghost" && "text-muted-foreground hover:text-destructive", className)}
          />
        }
      >
        {children ?? <Trash2 className="size-4" />}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{defaultDescription(itemLabel, description)}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>{cancelLabel}</DialogClose>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                try {
                  await onConfirm();
                  setOpen(false);
                } catch {
                  // O chamador trata/exibe o erro; o diálogo permanece aberto.
                }
              })
            }
          >
            {pending ? "Excluindo..." : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type ConfirmDeleteFormProps = CommonProps & {
  /** Server action (pode ser um action já vinculado com bind). */
  action: (formData: FormData) => Promise<void>;
  fields?: Record<string, string>;
  triggerLabel?: ReactNode;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
  ariaLabel?: string;
  disabled?: boolean;
};

/** Botão destrutivo com confirmação em diálogo (para exclusões via server-action form). */
export function ConfirmDeleteForm({
  title,
  itemLabel,
  description,
  confirmLabel = "Excluir",
  cancelLabel = "Cancelar",
  action,
  fields,
  triggerLabel,
  variant = "destructive",
  size = "sm",
  className,
  ariaLabel,
  disabled,
}: ConfirmDeleteFormProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!pending) setOpen(v); }}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant={variant}
            size={size}
            disabled={disabled}
            aria-label={ariaLabel}
            className={className}
          />
        }
      >
        {triggerLabel ?? (
          <>
            <Trash2 className="size-4" /> Excluir
          </>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{defaultDescription(itemLabel, description)}</DialogDescription>
        </DialogHeader>
        <form
          action={async (formData) => {
            setPending(true);
            try {
              await action(formData);
              setOpen(false);
            } finally {
              setPending(false);
            }
          }}
        >
          {fields
            ? Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)
            : null}
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>{cancelLabel}</DialogClose>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? "Excluindo..." : confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
