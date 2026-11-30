# Backup and Disaster Recovery - WorkHub

## Status (Fase Atual)

| Item | Status |
|---|---|
| Manifest `BackupManifest v1` (Zod) | Implementado com correções de integridade |
| Snapshot SQLite local seguro (`VACUUM INTO`) | Implementado/Testado localmente |
| Restore SQLite com dry-run/confirm/pre-restore/checksum | Implementado/Testado localmente |
| Export lógico versionado completo | Implementado/Testado localmente |
| Inventário de anexos/storage_operations | Implementado com classificação corrigida |
| Orquestrador de backup | Implementado com fixes de hash e tamanho |
| Planejador de restore (dry-run) | Implementado com validations aprimoradas |
| Backup Turso (export lógico remoto) | Implementado; restore binário não suportado |
| Criptografia de backup em repouso | Pendente |
| Agendamento automático | Pendente |

## Regras de Segurança

- `data/workhub.db` (banco pessoal) é **bloqueado** como origem de backup e destino de restore nesta fase. Scripts falham explicitamente.
- Restore real exige `--execute --confirm=RESTORE`; padrão é dry-run.
- Restore cria backup pré-restore do destino (quando destino existe e não é DB pessoal).
- Manifestos/logs não devem conter senhas, tokens, cookies ou segredos. URLs remotas podem ser redigidas.
- Não apagar automaticamente órfãos, metadados ausentes ou `storage_operations` pendentes/falhas.
- Testes usam bancos/diretórios temporários; não dependem de `sqlite3` CLI.
- **Não execute backup/restore diretamente no banco de produção (Turso)**. Use ambientes isolados.
- Caminhos de arquivos no manifesto devem ser validados contra path traversal.
- O hash do manifesto deve corresponder exatamente aos bytes do arquivo no disco.

## Tipos de Backup Disponíveis

### 1. Backup Local SQLite

- **Comando**: `npm run db:backup -- --database-url=file:./data/test.db ./backups`
- **Conteúdo**: `database.db` (snapshot binário via `VACUUM INTO`), `manifest.json`, `export/logical-export.json` (opcional), `attachments/*` (se `--copy-blobs`)
- **Orquestrador**: `src/lib/backup/orchestrator.orchestrateBackup()` com `origin: "local"`
- **Recuperabilidade**: `recoverable` quando integral (checksum válido, integridade OK, sem anexos faltantes)
- **Limitações**: Bloqueado para `data/workhub.db`. Requer acesso de arquivo ao sistema.

### 2. Export Lógico (Turso/libSQL)

- **Comando**: `DATABASE_URL=libsql://... DATABASE_AUTH_TOKEN=... npm run db:backup -- --origin=turso --out=./backups`
- **Conteúdo**: `manifest.json` apenas. **Não** contém snapshot SQLite binário.
- **Status no manifest**: `status=partial`, `consistency=incomplete`
- **Plano de restore**: `not_recoverable` para restore direto — requer reidratação do export + journal de migrations em banco isolado
- **Orquestrador**: `src/lib/backup/orchestrator.orchestrateBackup()` com `origin: "turso"`
- **Recuperabilidade**: Apenas através de procedimento manual: export lógico + migrations + reidratação em banco temporário
- **Limitações**: Nenhum snapshot binário. Dependente do journal de migrations para recuperação completa.

### 3. Inventário de Anexos

- **Comando**: Incluído no orchestrated backup com `--copy-blobs`
- **Estados de item**: `present`, `missing_file`, `copied`, `copy_failed`, `not_backed_up`, `not_copied`, `storage_unavailable`
- **Novo estado**: `storage_unavailable` — provedor indisponível, sem afirmar que arquivo está ausente
- **Orquestrador**: `src/lib/backup/inventory.inventoryAttachments()` com tratamento corrigido de provedor indisponível

## Diferença entre Backup SQLite e Exportação Lógica Turso

| Aspecto | Backup SQLite | Export Lógica Turso |
|---|---|---|
| Formato | Snapshot binário (`database.db`) | JSON versionado (`logical-export.json`) |
| Recuperação | `restoreSqliteDatabase` — substitui arquivo direto | Reidratação: export + migrations em banco isolado |
| Integridade verificada | `PRAGMA integrity_check` + checksum SHA-256 | Apenas checksum do manifest JSON |
| Restore direto | Suportado (com `--confirm RESTORE`) | **Não suportado** — risco de corrupção de dados |
| Consistência | Snapshot consistente via `VACUUM INTO` | Best-effort: queries independentes, sem garantia de snapshot único |
| Restore em produção | **Bloqueado** por regra de segurança | **Não recomendado** — ambiente isolado apenas |

## Como Validar um Backup

1. **Verificar integridade do manifest**:
   - Confira se `manifest.json` existe no diretório do backup
   - O hash SHA-256 dos arquivos listados em `files[]` deve ser verificável

2. **Validar checksum do manifesto**:
   ```bash
   sha256sum ./backups/<id>/manifest.json
   ```
   - Deve corresponder ao `sha256` listado no campo `files[]` com `kind: "manifest"`

3. **Validar tamanho dos arquivos**:
   - Os tamanhos em `files[]` (`sizeBytes`) devem corresponder aos arquivos reais no disco
   - O sistema agora usa `statSync` para obter o tamanho real do arquivo gravado

4. **Verificar integridade do banco (SQLite)**:
   - `sqlite3 database.db "PRAGMA integrity_check"` deve retornar `ok`
   - Foreign keys devem estar consistentes com o schema esperado

5. **Verificar anexos**:
   - Conferir o campo `existsInStorage` em cada item do inventário
   - Status `copied` significa que o blob foi incluído no backup
   - Status `storage_unavailable` significa provedor indisponível, **não** significa arquivo ausente
   - Status `missing_file` significa que o blob foi procurado e não encontrado

## Como Executar um Dry-Run

### Restore SQLite (dry-run)

```bash
# Padrão: dry-run, não realiza alterações
npm run db:restore -- ./backups/<id>/manifest.json

# Ou via CLI com dry-run explícito
npx tsx scripts/restore-db.ts ./backups/<id>/manifest.json --dry-run
```

**Resultado esperado**: `executed: false`, arquivo de destino não criado.

### Planejamento por manifesto

```bash
npx tsx src/lib/backup/cli.ts plan-restore --manifest=./backups/<id>/manifest.json
```

Isso gera um plano `RestorePlan` com:
- `recoverability`: `recoverable` / `partially_recoverable` / `not_recoverable`
- `checks`: lista de validações (manifest válido, checksums, integridade, existência de files)
- `actions`: passos necessários para a recuperação
- `missingFiles`, `missingAttachments`: arquivos/anexos ausentes

## Como Restaurar um SQLite em Ambiente Isolado

### Passo a Passo

```bash
# 1. Fazer backup de teste em ambiente isolado
cp data/workhub.db /tmp/test-backup.db

# 2. Verificar integridade do backup
sqlite3 /tmp/test-backup.db "PRAGMA integrity_check"
# Deve retornar: ok

# 3. Planejar o restore
npx tsx scripts/restore-db.ts /tmp/test-backup.db/manifest.json --target-db=/tmp/restored.db --dry-run

# 4. Executar o restore (requer confirmação)
npx tsx scripts/restore-db.ts /tmp/test-backup.db/manifest.json --target-db=/tmp/restored.db --execute --confirm=RESTORE

# 5. Verificar o restore
sqlite3 /tmp/restored.db "PRAGMA integrity_check"
sqlite3 /tmp/restored.db "SELECT count(*) FROM demands"
```

### Proteções Contra Execução Destrutiva

- O restore **nunca** será executado em `--dry-run` (padrão)
- O restore bloqueia o banco pessoal `data/workhub.db` explicitamente
- O restore cria backup pré-restore do destino antes de substituir (quando o destino existe)
- A validação de checksum do manifest é opcional (`--expected-sha256`) mas recomendada
- Falhas durante restore removem WAL/SHM antes da substituição para evitar estado inconsistente

## Limitações Atuais da Recuperação Turso

1. **Nenhum snapshot binário**: O backup Turso gera export lógico versionado, mas não substitui um snapshot/DR binário validado pelo provedor.
2. **Restauração direta não suportada**: O planner de restore classifica como `not_recoverable` para restore direto de backup Turso.
3. **Procedimento recomendado para DR Turso**:
   - Exportar o backup lógico do Turso
   - Aplicar as migrations do journal (do último hash conhecido ao estado atual)
   - Reidratar em um banco libSQL isolado e temporário
   - Validar os dados importados antes de considerar a recuperação bem-sucedida
4. **Backup pessoal bloqueado**: `data/workhub.db` não pode ser usado como origem de backup ou destino de restore nesta fase.

## Verificar Anexos

Para verificar o estado dos anexos em um backup:

```bash
# Listar informações do inventário
cat ./backups/<id>/manifest.json | jq '.attachments'

# Verificar exemplos específicos:
# - status "copied": blob incluso, recuperável
# - status "missing_file": blob ausente, não recuperável deste backup
# - status "storage_unavailable": provedor indisponível, verificar separadamente
# - status "not_backed_up": blob existe em storage mas não foi incluido no backup
```

## Identificar Backups Parciais

Um backup é classificado como `partial` quando:

- `manifest.status === "partial"`
- `manifest.consistency !== "consistent_strict"`
- Há warnings ou errors no manifest
- `manifest.attachments.missing > 0` ou `manifest.attachments.notBackedUp > 0`
- `manifest.scope === "db_only"` (aviso explícito no manifesto)
- Checks críticos falharem: `manifest_valid`, `database_integrity`, `database_backup`
- Arquivos faltando: `missingFiles.length > 0`

Nestes casos, o plano de restore classifica a recuperabilidade como `partially_recoverable` ou `not_recoverable`.

## Procedimentos que Ainda Exigem Intervenção Manual

1. **Restore em banco de produção (Turso)**: Não automatizado. Requer export lógico + reidratação manual em ambiente isolado.
2. **Criptografia de backup em repouso**: Não implementado. Requer integração com KMS ou armazenamento criptografado.
3. **Agendamento automático**: Não implementado. Requer cron job ou scheduler externo.
4. **Restauração de Vercel Blob**: Não implementado. Dependente de validação externa do provedor.
5. **Detecção de órfãos no Blob**: Requer suporte `list/exists/stat` no provider, não disponível nesta fase.

## Como Agir diante de uma Falha de Migration em Produção

1. **Não entre em pânico**: A migration falha geralmente não corrompe dados existentes ( migrations são aditivas).
2. **Verificar o erro**: Capturar o erro completo do `drizzle-kit migrate` ou do banco.
3. **Confirmar estado atual**: Verificar quais migrations já estão registradas em `__drizzle_migrations`.
4. **Backup preventivo**: Se possível, fazer backup do banco antes de tentar correção.
5. **Correção planejada**: Criar nova migration (ex: 0007) com as alterações necessárias, testada em ambiente isolado.
6. **Aplicar em produção com cuidado**: Após validação em staging, aplicar a nova migration com `drizzle-kit migrate`.
7. **Validar pós-migration**: `typecheck`, `build`, testes de integração, e verificar contagens de tabelas/registros.

## Exemplos de Comandos (Não Executar em Produção)

```bash
# Backup local (SQLite)
npm run db:backup -- --database-url=file:./data/test.db ./backups

# Backup com anexos (local)
npm run db:backup -- --database-url=file:./data/test.db --storage-root=./data/uploads --copy-blobs --out=./backups

# Backup lógico Turso (export only)
DATABASE_URL=libsql://workhub-prod... DATABASE_AUTH_TOKEN=... npm run db:backup -- --origin=turso --out=./backups --no-export

# Restore dry-run (SQLite)
npm run db:restore -- ./backups/<id>/manifest.json

# Restore com confirmação (SQLite, não em data/workhub.db!)
npm run db:restore -- ./backups/<id>/manifest.json --target-db=./data/tmp-restore.db --execute --confirm=RESTORE

# Planejar restore a partir de manifesto
npx tsx src/lib/backup/cli.ts plan-restore --manifest=./backups/<id>/manifest.json
```