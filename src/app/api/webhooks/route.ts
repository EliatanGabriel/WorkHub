import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { activityLogs } from "@/lib/db/schema";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const event = body.event || "unknown";
    const payload = body.payload || {};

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
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid payload" },
      { status: 400 }
    );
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