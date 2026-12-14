import { NextResponse } from "next/server";
import { safeEqual } from "./safe-equal";

export type CronAuthResult = "ok" | "missing-config" | "unauthorized";

/**
 * Verifica o segredo de cron (Authorization: Bearer ou x-cron-secret).
 * - Segredo configurado: exige correspondência (comparação constant-time).
 * - Segredo ausente em produção: fail-closed ("missing-config").
 * - Segredo ausente fora de produção: permitido apenas para desenvolvimento local.
 */
export async function verifyCronSecret(headers: Headers): Promise<CronAuthResult> {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return process.env.NODE_ENV === "production" ? "missing-config" : "ok";
  }
  const auth = headers.get("authorization") ?? "";
  const bearer = auth.match(/^Bearer\s+(.+)$/i)?.[1] ?? headers.get("x-cron-secret") ?? "";
  if (!bearer) return "unauthorized";
  return (await safeEqual(bearer, secret)) ? "ok" : "unauthorized";
}

export function cronAuthErrorResponse(result: Exclude<CronAuthResult, "ok">): NextResponse {
  if (result === "missing-config") {
    console.error("[cron] CRON_SECRET não configurado em produção; execução recusada (fail-closed).");
    return NextResponse.json({ error: "Configuração de segurança ausente no servidor." }, { status: 503 });
  }
  return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
}
