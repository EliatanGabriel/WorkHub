# Arquitetura - WorkHub

## Visão
Monólito modular Next.js 16.4.6 App Router, TypeScript strict, Drizzle/libSQL, Tailwind 4/shadcn.

## Módulos
- `src/modules/*`: service/actions por domínio.
- `src/lib/db/schema` + `drizzle/*`: schema/migrations append-only.
- `src/lib/storage`: `StorageProvider` (`local`, `vercel-blob`); produção bloqueia local. **Implementado/Testado localmente**.
- `src/lib/security/access-core.ts`: token de acesso versionado HMAC-SHA256 com `exp`, edge-safe. **Implementado/Testado localmente**.
- `src/lib/security/access.ts`: integração server-side. **Implementado/Testado localmente**.
- `src/lib/security/rate-limit/*`: `types`, `policies`, `client-ip`, `memory`, `distributed-upstash`, `index`. Provider selecionado por env; `memory` só dev/test; produção exige `upstash`. **Implementado/Testado localmente; Dependente de validação externa Upstash**.
- `src/proxy.ts`: proteção de rota/API com access-core. **Implementado/Testado localmente**.

## Rate limit (Fase 7.3)
- **Interface**: `RateLimitProvider.check/peek/reset?`, `RateLimitPolicy`, `RateLimitResult`.
- **Política atual**: `access_login` (sliding window, 10/10min, fail-closed, timeout 400ms).
- **Memory provider**: Map em processo, cleanup oportunista, peek sem consumir. Dev/test apenas.
- **Upstash provider**: Redis REST + script Lua `EVAL` para sliding window (ZSET + janela), namespace `workhub:rl:v1:*`, timeout curto. Sem credenciais no cliente.
- **Seleção**: prod rejeita `memory`; upstash requer `UPSTASH_REDIS_REST_URL/TOKEN`. Falha do provider em política closed retorna fallback bloqueado; open permitiria.
- **Integração `/access`**: `peek` antes da validação; senha inválida consome; senha correta não consome; UI mostra retry.

## Anexos
- Upload: valida/entidade existe -> gera `storagePath` determinístico -> registra `PENDING_UPLOAD` antes da escrita -> salva storage -> insere metadado -> COMPLETED; falhas registram FAILED com `storagePath`/fase/compensação. **Implementado/Testado localmente**.
- Delete: PENDING_DELETE -> remove metadado DB -> remove storage -> COMPLETED/FAILED. Idempotente. **Implementado/Testado localmente**.
- `storage_operations` para rastreabilidade/reconciliação. **Implementado/Testado localmente**.

## Backup/restore (Fase 7.4.2)
- `src/lib/backup/*`: manifesto Zod v1, checksum SHA-256, snapshot SQLite `VACUUM INTO`, restore dry-run/confirm/pre-restore, export lógico versionado completo, inventário de anexos por `storagePath`, orquestrador e restore planner. **Implementado/Testado localmente**.
- Scripts: `db:backup`, `db:restore`, `db:export`; CLI `src/lib/backup/cli.ts`. Bloqueio de `data/workhub.db`. **Implementado/Testado localmente**.
- Limites: sem backup Turso/Blob real, sem atomicidade DB+storage, sem restore de blobs, sem agendamento. **Dependente de validação externa/Pendente**.

## Deploy alvo
- Vercel + Turso/libSQL + Vercel Blob + Upstash Redis (rate limit). **Não implementado**.
