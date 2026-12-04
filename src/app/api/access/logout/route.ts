import { NextResponse } from "next/server";
import { ACCESS_COOKIE } from "@/lib/security/access-cookie";

export async function POST(request: Request) {
  const response = NextResponse.redirect(new URL("/access", request.url));
  response.cookies.set(ACCESS_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return response;
}
