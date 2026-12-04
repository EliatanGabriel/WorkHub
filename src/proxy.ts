import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, expectedAccessToken } from "./lib/security/access-cookie";

const PUBLIC_PREFIXES = ["/access", "/api/access", "/api/cron", "/api/webhooks", "/_next", "/offline"];
const PUBLIC_FILES = new Set(["/manifest.json", "/favicon.ico", "/icon.svg", "/apple-icon.png", "/robots.txt"]);

export async function proxy(request: NextRequest) {
  const password = process.env.WORKHUB_ACCESS_PASSWORD;
  if (!password) return NextResponse.next();

  const { pathname } = request.nextUrl;
  if (PUBLIC_FILES.has(pathname) || PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next();
  }

  const cookie = request.cookies.get(ACCESS_COOKIE)?.value;
  if (cookie && cookie === (await expectedAccessToken(password))) {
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
