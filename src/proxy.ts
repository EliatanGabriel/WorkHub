import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, expectedAccessToken } from "./lib/security/access-cookie";
import { safeEqual } from "./lib/security/safe-equal";
import { getMissingProductionSecrets, isAccessAuthDisabled } from "./lib/env";

const PUBLIC_PREFIXES = ["/access", "/api/access", "/api/cron", "/api/webhooks", "/_next", "/offline"];
const PUBLIC_FILES = new Set(["/manifest.json", "/favicon.ico", "/icon.svg", "/apple-icon.png", "/robots.txt"]);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProduction = process.env.NODE_ENV === "production";

  // Fail-closed em produção: sem os segredos obrigatórios, nada é liberado
  // (exceto a própria página /access, que exibe o erro de configuração).
  if (isProduction && getMissingProductionSecrets().length > 0) {
    if (pathname === "/access") return NextResponse.next();
    return new NextResponse("Configuração de segurança ausente no servidor.", { status: 503 });
  }

  if (isAccessAuthDisabled()) return NextResponse.next();

  const password = process.env.WORKHUB_ACCESS_PASSWORD;
  if (!password) return NextResponse.next();

  if (PUBLIC_FILES.has(pathname) || PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next();
  }

  const cookie = request.cookies.get(ACCESS_COOKIE)?.value;
  if (cookie && (await safeEqual(cookie, await expectedAccessToken(password)))) {
    return NextResponse.next();
  }

  const next = `${pathname}${request.nextUrl.search}`;
  const url = new URL("/access", request.url);
  url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
