export function formatMinor(value: number, currency = "BRL", locale = "pt-BR"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format((value || 0) / 100);
}

function stripCurrency(raw: string): string {
  return raw.trim().replace(/\s+/g, "").replace(/^R\$/i, "").replace(/^BRL/i, "");
}

/** Conversão estrita para centavos inteiros, aceitando formato BRL e internacional comuns. */
export function parseMoneyMinorStrict(raw: string | number | null | undefined): number {
  if (raw === null || raw === undefined || raw === "") throw new Error("Valor obrigatório");
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) throw new Error("Valor inválido");
    const cents = Math.round(raw * 100);
    if (!Number.isSafeInteger(cents)) throw new Error("Valor fora do limite");
    return cents;
  }
  let value = stripCurrency(raw);
  if (!value) throw new Error("Valor obrigatório");
  let sign = BigInt(1);
  if (value.startsWith("+")) value = value.slice(1);
  else if (value.startsWith("-")) { sign = BigInt(-1); value = value.slice(1); }
  if (!value || value.includes("+") || value.includes("-")) throw new Error("Valor inválido");

  const comma = value.lastIndexOf(",");
  const dot = value.lastIndexOf(".");
  let normalized = value;
  if (comma >= 0 && dot >= 0) {
    if (comma > dot) normalized = value.replace(/\./g, "").replace(",", ".");
    else normalized = value.replace(/,/g, "");
  } else if (comma >= 0) {
    normalized = value.replace(",", ".");
  } else if (dot >= 0) {
    // `1.000`, `1.000.000` em BRL são milhares; `1.00` é decimal.
    if (/^\d{1,3}(?:\.\d{3})+$/.test(value)) normalized = value.replace(/\./g, "");
  }
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) throw new Error("Valor inválido; use no máximo duas casas decimais");
  const [wholePart, fractionPart = ""] = normalized.split(".");
  let whole: bigint;
  try { whole = BigInt(wholePart); } catch { throw new Error("Valor inválido"); }
  const fraction = BigInt((fractionPart + "00").slice(0, 2) || "0");
  const cents = sign * (whole * BigInt(100) + fraction);
  const max = BigInt(Number.MAX_SAFE_INTEGER);
  if (cents > max || cents < -max) throw new Error("Valor fora do limite");
  return Number(cents);
}

/** Compatibilidade: aceita vazio/inválido como zero; ações Finance usam `parseMoneyMinorStrict`. */
export function parseMoneyMinor(raw: string | number | null | undefined): number {
  if (raw === null || raw === undefined || raw === "") return 0;
  try { return parseMoneyMinorStrict(raw); } catch { return 0; }
}

export function monthKey(dateKey = new Date().toISOString().slice(0, 10)): string { return dateKey.slice(0, 7); }
