import { NextResponse } from "next/server";
import path from "node:path";
import { getStorageProvider } from "@/lib/storage";
import { db } from "@/lib/db/client";
import { attachments } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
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
    const downloadTypes = new Set(["application/zip", "application/x-zip-compressed", "application/yaml", "application/x-yaml", "text/yaml", "text/x-yaml"]);
    const disposition = downloadTypes.has(row.mimeType) || row.mimeType.startsWith("application/vnd.openxmlformats-officedocument") ? "attachment" : "inline";
    return new NextResponse(body, {
      headers: {
        "Content-Type": row.mimeType,
        "Content-Length": String(row.size),
        "Content-Disposition": `${disposition}; filename="${row.originalName.replace(/["\r\n]/g, "")}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
