# Backup e Restauração - WorkHub

## Status (Fase 7.4.2)

| Item | Status |
|---|---|
| Manifesto `BackupManifest v1` (Zod) | **Implementado/Testado localmente** |
| Snapshot SQLite local seguro (`VACUUM INTO`) | **Implementado/Testado localmente** |
| Restore SQLite com dry-run/confirm/pre-restore/checksum | **Implementado/Testado localmente** |
| Export lógico versionado completo | **Implementado/Testado localmente** |
| Inventário de anexos/storage_operations | **Implementado/Testado localmente** |
| Orquestrador de backup | **Implementado/Testado localmente** |
| Restore planner (dry-run) | **Implementado/Testado localmente** |
| Backup Turso (export lógico remoto) | **Implementado; restore binário não suportado** |
| Backup/restore real Vercel Blob | **Dependente de validação externa** |
| Criptografia de backup em repouso/gestão de chaves | **Pendente** |
| Agendamento automático | **Pendente** |

## Regras de segurança
- `data/workhub.db` (banco pessoal) é **bloqueado** como origem de backup e destino de restore nesta fase. Scripts falham explicitamente.
- Restore real exige `--execute --confirm=RESTORE`; padrão é dry-run.
- Restore cria backup pré-restore do destino (quando destino existe e não é DB pessoal).
- Manifestos/logs não devem conter senhas, tokens, cookies ou segredos. URLs remotas podem ser redigidas.
- Não apagar automaticamente órfãos, metadados ausentes ou `storage_operations` pendentes/falhas.
- Testes usam bancos/diretórios temporários; não dependem de `sqlite3` CLI.

## Backup local (SQLite temporário/isolado)

```bash
# Backup DB seguro (gera diretório exclusivo com database.db + manifest.json)
npm run db:backup -- --database-url=file:./data/test.db ./backups

# Backup orquestrado (DB + export lógico + inventário de anexos; storage local opcional)
npm run db:backup -- --database-url=file:./data/test.db --storage-root=./data/uploads --copy-blobs --out=./backups
```

Saída: `backups/workhub-backup-<timestamp>-<rand>/` contendo `db/database.db`, `export/logical-export.json` (quando habilitado), `attachments/*` (quando `--copy-blobs`), `manifest.json`.

## Validação e planejamento de restore

```bash
# Dry-run de restore (padrão)
npm run db:restore -- ./backups/<id>/manifest.json

# Planejamento por manifesto
npx tsx src/lib/backup/cli.ts plan-restore --manifest=./backups/<id>/manifest.json
```

O planner classifica como `recoverable`, `partially_recoverable` ou `not_recoverable` com checks, arquivos faltantes, anexos faltantes, órfãos e operações pendentes.

## Restore real (apenas banco temporário/isolado)

```bash
# Requer --execute e --confirm=RESTORE; alvo NÃO pode ser data/workhub.db
npm run db:restore -- ./backups/<id>/manifest.json --target-db=./data/tmp-restore.db --execute --confirm=RESTORE
```

Proteções: valida existência, checksum do manifesto (quando informado), integridade SQLite do backup, bloqueio de `data/workhub.db`, backup pré-restore, remoção segura de WAL/SHM antes de substituir, validação de integridade pós-restore.

## Export lógico

```bash
npm run db:export -- ./backups
```

Formato versionado (`formatVersion=1`) com metadados, hash do journal de migrations, contagens e linhas por tabela. Inclui **todas** as tabelas do schema atual, incluindo auth/sistema e `storage_operations`. **Não** é backup completo de binários de anexos.

## Turso/libSQL

```bash
DATABASE_URL=libsql://... DATABASE_AUTH_TOKEN=... npm run db:backup -- --origin=turso --out=./backups
```

O manifesto gerado é válido, mas não contém snapshot SQLite binário: `status=partial`, `consistency=incomplete` e o plano de restore reporta `not_recoverable` para restore direto. Use o export lógico + journal de migrations para reidratar um banco isolado; para DR binário, utilize o procedimento oficial do provedor Turso e valide-o em ambiente separado.

## Manifesto `BackupManifest v1`
Campos principais: `backupId`, `createdAtUtc`, `appVersion`, `gitCommit`, `origin`, `backupType`, `scope`, `migrationJournalHash`, `migrations`, `tableCounts`, `database`, `attachments`, `storageOperations`, `files` (path+sha256+size+kind), `consistency`, `status`, `warnings`, `errors`.

Consistência:
- `consistent_strict`: quiescência/manutenção comprovada (não declarada automaticamente).
- `consistent_best_effort`: execução normal com checks; pode ter janela de inconsistência.
- `incomplete`: faltas/falhas parciais.
- `failed`: backup não utilizável.

## Inventário de anexos
- Identidade canônica: `storagePath` (nunca URL pública).
- Estados: `present`, `missing_file`, `copied`, `copy_failed`, `not_copied`.
- Detecta: metadado sem arquivo, arquivo órfão (quando provider suporta `list`), `PENDING_UPLOAD/PENDING_DELETE/FAILED` em `storage_operations`.
- Não exclui/modifica arquivos ou metadados automaticamente.

## Limitações conhecidas
- Turso remoto gera export lógico versionado, mas não substitui snapshot/DR binário validado pelo provedor. **Dependente de validação externa**.
- Vercel Blob real não validado para cópia/restauração de binários. **Dependente de validação externa**.
- Não há atomicidade DB+Blob; consistência é verificável/best-effort.
- `VercelBlobStorageProvider` não implementa `list/exists/stat` nesta fase; inventário completo de órfãos no Blob depende de extensão futura e validação oficial.
- Blob público (`access:"public"`) permanece risco conhecido; manifestos não devem expor URLs.
- Backup pessoal `data/workhub.db` bloqueado por regra de segurança da fase.
- Restore de blobs não implementado.
