import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  getAccessConfigFromEnv,
  isProductionMisconfigured,
  sanitizeNextPath,
  verifyAccessCookieValue,
} from "@/lib/security/access-core";

const PUBLIC_PREFIXES = ["/access", "/_next", "/favicon.ico", "/manifest", "/api/access"];

export async function proxy(req: NextRequest) {
  const config = getAccessConfigFromEnv(process.env);
  if (isProductionMisconfigured(config)) {
    const url = req.nextUrl.clone();
    if (url.pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "WORKHUB_ACCESS_PASSWORD must be set in production" }, { status: 503 });
    }
    url.pathname = "/access";
    url.searchParams.set("error", "config");
    return NextResponse.redirect(url);
  }
  if (!config.password) return NextResponse.next();

  const { pathname } = req.nextUrl;
  if (PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next();

  const ok = await verifyAccessCookieValue(req.cookies.get(ACCESS_COOKIE)?.value, config);
  if (ok) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/access";
  url.searchParams.set("next", sanitizeNextPath(pathname + (req.nextUrl.search || "")));
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
