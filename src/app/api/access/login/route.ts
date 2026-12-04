import { NextResponse } from "next/server";
import { ACCESS_COOKIE, expectedAccessToken } from "@/lib/security/access-cookie";

function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  return value;
}

export async function POST(request: Request) {
  const form = await request.formData();
  const password = String(form.get("password") ?? "");
  const next = safeNext(String(form.get("next") ?? "/dashboard"));
  const configured = process.env.WORKHUB_ACCESS_PASSWORD;

  if (!configured) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (!password || password !== configured) {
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
