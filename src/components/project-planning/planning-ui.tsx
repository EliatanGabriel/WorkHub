"use client";

import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { toDateInputValue } from "@/lib/dates";

export function dateInputValue(value?: Date | string | null) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  return toDateInputValue(Number.isNaN(date.getTime()) ? null : date);
}

export function usePlanningAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    (task: () => Promise<void>, successMessage?: string) => {
      setError(null);
      startTransition(async () => {
        try {
          await task();
          if (successMessage) toast.success(successMessage);
        } catch (e) {
          const message = e instanceof Error ? e.message : "Não foi possível salvar. Tente novamente.";
          setError(message);
          toast.error(message);
        }
      });
    },
    [],
  );

  return { pending, error, run };
}

export function Field({
  label,
  children,
  hint,
  className,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="text-xs font-medium text-foreground">{label}</span>
      {children}
      {hint ? <span className="block text-[11px] leading-relaxed text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

export function LongField({
  label,
  name,
  defaultValue,
  placeholder,
  rows = 3,
  className,
  hint,
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  placeholder?: string;
  rows?: number;
  className?: string;
  hint?: string;
}) {
  return (
    <Field label={label} className={className} hint={hint}>
      <Textarea name={name} defaultValue={defaultValue ?? ""} placeholder={placeholder} rows={rows} />
    </Field>
  );
}

export function TextInputField({
  label,
  name,
  defaultValue,
  placeholder,
  type = "text",
  className,
  required,
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  placeholder?: string;
  type?: string;
  className?: string;
  required?: boolean;
}) {
  return (
    <Field label={label} className={className}>
      <Input name={name} type={type} defaultValue={defaultValue ?? ""} placeholder={placeholder} required={required} />
    </Field>
  );
}

export function SelectField({
  label,
  name,
  defaultValue,
  options,
  className,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  className?: string;
}) {
  return (
    <Field label={label} className={className}>
      <select
        name={name}
        defaultValue={defaultValue}
        className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive">
      {message}
    </p>
  );
}

export function FormAction({ pending, label }: { pending: boolean; label: string }) {
  return (
    <div className="flex justify-end">
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Salvando..." : label}
      </Button>
    </div>
  );
}

export function StatusPill({ label, tone = "secondary" }: { label: string; tone?: "secondary" | "success" | "warning" | "danger" | "info" }) {
  const tones = {
    secondary: "bg-muted text-muted-foreground border-border",
    success: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
    warning: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
    danger: "bg-destructive/10 text-destructive border-destructive/20",
    info: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20",
  } as const;
  return <Badge variant="outline" className={cn("text-[10px]", tones[tone])}>{label}</Badge>;
}

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  const safe = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)} aria-hidden="true">
      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${safe}%` }} />
    </div>
  );
}

export { Label };
