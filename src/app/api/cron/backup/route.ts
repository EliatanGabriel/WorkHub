import { NextResponse } from "next/server";
import { executeScheduledBackup } from "@/lib/backup/scheduled-backup";
import { cronAuthErrorResponse, verifyCronSecret } from "@/lib/security/cron-auth";

// O Vercel Cron só dispara GET (com Authorization: Bearer $CRON_SECRET);
// por isso GET e POST executam o backup real após autenticar.
export const maxDuration = 60;

async function run(request: Request) {
  const auth = await verifyCronSecret(request.headers);
  if (auth !== "ok") return cronAuthErrorResponse(auth);

  const result = await executeScheduledBackup();

  if (result.status === "completed") {
    return NextResponse.json(
      {
        success: true,
        executionId: result.executionId,
        status: result.manifestStatus,
        backupId: result.backupId,
        consistency: result.consistency,
        manifestPath: result.manifestPath,
        sha256Path: result.sha256Path,
        durationMs: result.durationMs,
        warnings: result.warnings,
        errors: result.errors,
        retention: result.retention,
      },
      { status: 200 },
    );
  }
  if (result.status === "disabled") {
    return NextResponse.json(
      { success: false, disabled: true, error: "Backups automáticos desativados nas configurações", executionId: result.executionId },
      { status: 200 },
    );
  }
  if (result.status === "locked") {
    return NextResponse.json(
      { success: false, error: "Outra execução de backup está em andamento", executionId: result.executionId, lockId: result.lockId },
      { status: 409 },
    );
  }
  return NextResponse.json(
    { success: false, error: "Falha ao executar backup", executionId: result.executionId },
    { status: 500 },
  );
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
