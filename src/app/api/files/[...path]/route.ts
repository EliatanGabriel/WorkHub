import { NextResponse } from "next/server";
import path from "node:path";
import { getStorageProvider } from "@/lib/storage";
import { db } from "@/lib/db/client";
import { attachments } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { verifyAccessCookie, ACCESS_COOKIE } from "@/lib/security/access";

export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const password = process.env.WORKHUB_ACCESS_PASSWORD;
  if (process.env.NODE_ENV === "production" && !password) {
    return NextResponse.json({ error: "WORKHUB_ACCESS_PASSWORD must be set in production" }, { status: 503 });
  }
  if (password) {
    const cookie = req.headers.get("cookie") ?? "";
    const match = cookie.match(new RegExp("(?:^|; )" + ACCESS_COOKIE + "=([^;]*)"));
    const value = match ? decodeURIComponent(match[1]) : null;
    if (!await verifyAccessCookie(value)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { path: parts } = await params;
  const storagePath = path.posix.normalize(parts.map(decodeURIComponent).join("/"));
  if (storagePath.startsWith("..") || storagePath.includes("/../") || path.isAbsolute(storagePath)) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }
  const [row] = await db.select().from(attachments).where(eq(attachments.storagePath, storagePath)).limit(1);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    const buffer = await getStorageProvider().read(row.storagePath);
    const body = new Uint8Array(buffer);
    return new NextResponse(body, {
      headers: {
        "Content-Type": row.mimeType,
        "Content-Length": String(row.size),
        "Content-Disposition": `inline; filename="${row.originalName.replace(/["\r\n]/g, "")}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
