import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { activityLogs } from "@/lib/db/schema";
import { safeEqual } from "@/lib/security/safe-equal";

async function webhookAuthorized(request: Request): Promise<"ok" | "missing-config" | "unauthorized"> {
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret) {
    return process.env.NODE_ENV === "production" ? "missing-config" : "ok";
  }
  const header = request.headers.get("x-webhook-secret") ?? "";
  const auth = request.headers.get("authorization") ?? "";
  const bearer = auth.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  const provided = header || bearer;
  if (!provided) return "unauthorized";
  return (await safeEqual(provided, secret)) ? "ok" : "unauthorized";
}

export async function POST(request: Request) {
  const auth = await webhookAuthorized(request);
  if (auth === "missing-config") {
    console.error("[webhooks] WEBHOOK_SECRET não configurado em produção; requisição recusada (fail-closed).");
    return NextResponse.json({ error: "Configuração de segurança ausente no servidor." }, { status: 503 });
  }
  if (auth === "unauthorized") {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  try {
    const body = await request.json();
    const event = typeof body?.event === "string" && body.event ? body.event : "unknown";
    const payload = body?.payload && typeof body.payload === "object" ? body.payload : {};

    await db.insert(activityLogs).values({
      id: `webhook-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      userId: "system",
      action: `webhook:${event}`,
      entityType: "webhook",
      entityId: event,
      metadata: JSON.stringify(payload),
    });

    return NextResponse.json({ success: true, event }, { status: 200 });
  } catch (error) {
    console.error("[webhooks] payload inválido", error);
    return NextResponse.json({ error: "Payload inválido" }, { status: 400 });
  }
}

export async function GET() {
  return NextResponse.json({
    status: "operacional",
    endpoint: "/api/webhooks",
    methods: ["POST"],
    description: "Recebe eventos externos via webhook",
  });
}
