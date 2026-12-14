import { NextResponse } from "next/server";
import { ACCESS_COOKIE, expectedAccessToken } from "@/lib/security/access-cookie";
import { safeEqual } from "@/lib/security/safe-equal";
import {
  RATE_LIMIT_POLICIES,
  getTrustedClientIp,
  peekRateLimit,
  reserveRateLimit,
} from "@/lib/security/rate-limit";
import { getMissingProductionSecrets } from "@/lib/env";

export const RATE_LIMITED_MESSAGE = "Muitas tentativas. Aguarde antes de tentar novamente.";
export const UNAVAILABLE_MESSAGE = "Acesso temporariamente indisponível. Tente novamente em instantes.";

function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  return value;
}

function isBrowserForm(request: Request) {
  if (request.headers.get("sec-fetch-mode") === "navigate") return true;
  return (request.headers.get("accept") ?? "").includes("text/html");
}

function blockedResponse(request: Request, next: string, kind: "rate-limit" | "unavailable", retryAfterMs?: number) {
  const message = kind === "rate-limit" ? RATE_LIMITED_MESSAGE : UNAVAILABLE_MESSAGE;
  if (isBrowserForm(request)) {
    const res = NextResponse.redirect(new URL(`/access?error=${kind}&next=${encodeURIComponent(next)}`, request.url));
    if (retryAfterMs) res.headers.set("Retry-After", String(Math.max(1, Math.ceil(retryAfterMs / 1000))));
    return res;
  }
  const headers: Record<string, string> = {};
  if (retryAfterMs) headers["Retry-After"] = String(Math.max(1, Math.ceil(retryAfterMs / 1000)));
  return NextResponse.json({ error: message }, { status: 429, headers });
}

export async function POST(request: Request) {
  const form = await request.formData();
  const password = String(form.get("password") ?? "");
  const next = safeNext(String(form.get("next") ?? "/dashboard"));
  const configured = process.env.WORKHUB_ACCESS_PASSWORD;

  // Fail-closed em produção sem configuração completa.
  if (process.env.NODE_ENV === "production" && getMissingProductionSecrets().length > 0) {
    return NextResponse.json({ error: "Configuração de segurança ausente no servidor." }, { status: 503 });
  }

  if (!configured) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  const policy = RATE_LIMIT_POLICIES.accessLogin;
  const ip = getTrustedClientIp(request.headers).ip ?? "unknown";
  const key = `access_login:${ip}`;

  // Peek antes de validar: bloqueado (limite ou provider indisponível) não
  // consome tentativa extra; senha correta não consome; senha inválida consome.
  const peek = await peekRateLimit(key, policy);
  if (peek.blocked) {
    return blockedResponse(request, next, peek.source === "fallback" ? "unavailable" : "rate-limit", peek.retryAfterMs);
  }

  if (!password || !(await safeEqual(password, configured))) {
    await reserveRateLimit(key, policy);
    return NextResponse.redirect(new URL(`/access?error=1&next=${encodeURIComponent(next)}`, request.url));
  }

  const response = NextResponse.redirect(new URL(next, request.url));
  response.cookies.set(ACCESS_COOKIE, await expectedAccessToken(configured), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
