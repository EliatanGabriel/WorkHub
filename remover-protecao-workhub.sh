#!/usr/bin/env bash
set -euo pipefail

echo "=== Remoção da autenticação do WorkHub ==="

python3 <<'PY'
from pathlib import Path
from datetime import datetime
import shutil

files = {
    "proxy": Path("src/proxy.ts"),
    "access": Path("src/lib/security/access.ts"),
    "files": Path("src/app/api/files/[...path]/route.ts"),
    "reports": Path("src/app/api/reports/export/route.ts"),
}

for name, file in files.items():
    if not file.is_file():
        raise SystemExit(f"ERRO: arquivo não encontrado: {file}")

contents = {name: file.read_text() for name, file in files.items()}

old_assert = '''export async function assertAccess() {
  if (!(await hasAccess())) throw new Error("Acesso não autorizado");
}'''

old_files_import = 'import { verifyAccessCookie, ACCESS_COOKIE } from "@/lib/security/access";'

old_files_auth = '''  const password = process.env.WORKHUB_ACCESS_PASSWORD;
  if (process.env.NODE_ENV === "production" && !password) {
    return NextResponse.json({ error: "WORKHUB_ACCESS_PASSWORD must be set in production" }, { status: 503 });
  }
  if (password) {
    const cookie = req.headers.get("cookie") ?? "";
    const match = cookie.match(new RegExp("(?:^|; )" + ACCESS_COOKIE + "=([^;]*)"));
    const value = match ? decodeURIComponent(match[1]) : null;
    if (!await verifyAccessCookie(value)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
'''

old_reports_import = 'import { verifyAccessCookie, ACCESS_COOKIE } from "@/lib/security/access";'

old_reports_auth = '''  const password = process.env.WORKHUB_ACCESS_PASSWORD;
  if (process.env.NODE_ENV === "production" && !password) {
    return NextResponse.json({ error: "WORKHUB_ACCESS_PASSWORD must be set in production" }, { status: 503 });
  }
  if (password) {
    const value = req.cookies.get(ACCESS_COOKIE)?.value;
    if (!await verifyAccessCookie(value)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
'''

checks = [
    ("access", old_assert),
    ("files", old_files_import),
    ("files", old_files_auth),
    ("reports", old_reports_import),
    ("reports", old_reports_auth),
]

for name, snippet in checks:
    if snippet not in contents[name]:
        raise SystemExit(
            f"ERRO: trecho esperado não encontrado em {files[name]}. "
            "Nenhum arquivo foi alterado."
        )

# Preparar todas as alterações em memória antes de gravar.
updated = dict(contents)

updated["proxy"] = '''import { NextResponse, type NextRequest } from "next/server";

export function proxy(_req: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
'''

updated["access"] = updated["access"].replace(
    old_assert,
    '''export async function assertAccess() {
  return;
}'''
)

updated["files"] = (
    updated["files"]
    .replace(old_files_import + "\n", "")
    .replace(old_files_auth, "")
    .replace("export async function GET(req: Request,", 
             "export async function GET(_req: Request,")
)

updated["reports"] = (
    updated["reports"]
    .replace(old_reports_import + "\n", "")
    .replace(old_reports_auth, "")
)

# Criar backups antes de gravar qualquer alteração.
backup = Path("backups") / (
    "antes-remocao-senha-" + datetime.now().strftime("%Y%m%d-%H%M%S")
)

for name, file in files.items():
    destination = backup / file
    destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(file, destination)

# Gravar arquivos modificados.
for name, file in files.items():
    file.write_text(updated[name])

print("\nAlterações realizadas:")
for name, file in files.items():
    print(f"  OK: {file}")

print(f"\nBackups preservados em: {backup}")
PY

echo
echo "=== Processo concluído ==="
