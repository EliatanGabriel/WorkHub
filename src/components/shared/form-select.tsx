"use client";

import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type FormSelectOption = { value: string; label: string };

const EMPTY_VALUE = "__workhub_empty_option__";

function toRaw(value: string | null | undefined): string | null {
  if (value === undefined) return null;
  return value === "" ? EMPTY_VALUE : value;
}

function fromRaw(value: string | null): string {
  return value === EMPTY_VALUE || value === null ? "" : value;
}

export type FormSelectProps = {
  name?: string;
  options: ReadonlyArray<FormSelectOption>;
  /** Valor inicial (não-controlado). Use "" para a opção vazia, se houver. */
  defaultValue?: string;
  /** Valor controlado (use junto com onValueChange). */
  value?: string;
  onValueChange?: (value: string) => void;
  ariaLabel?: string;
  placeholder?: string;
  triggerClassName?: string;
  size?: "sm" | "default";
  disabled?: boolean;
  required?: boolean;
  id?: string;
};

/**
 * Select padronizado sobre `ui/select` (Base UI), compatível com formulários
 * HTTP: o campo é enviado por um hidden input próprio já com o valor real
 * ("" para a opção vazia) — o sentinela interno nunca vaza para o submit.
 */
export function FormSelect({
  name,
  options,
  defaultValue,
  value,
  onValueChange,
  ariaLabel,
  placeholder,
  triggerClassName,
  size,
  disabled,
  required,
  id,
}: FormSelectProps) {
  const isControlled = value !== undefined;
  const [internal, setInternal] = useState<string | null>(() => toRaw(defaultValue));
  const rawValue = isControlled ? toRaw(value) : internal;
  const mappedValue = fromRaw(rawValue);
  const items = options.map((option) => ({
    value: option.value === "" ? EMPTY_VALUE : option.value,
    label: option.label,
  }));

  return (
    <>
      {name ? <input type="hidden" name={name} value={mappedValue} /> : null}
      <Select
        value={rawValue}
        items={items}
        onValueChange={(next) => {
          if (!isControlled) setInternal(next);
          onValueChange?.(fromRaw(next));
        }}
        disabled={disabled}
        required={required}
      >
        <SelectTrigger id={id} size={size} aria-label={ariaLabel} className={cn("w-full", triggerClassName)}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value || EMPTY_VALUE} value={option.value === "" ? EMPTY_VALUE : option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );
}
