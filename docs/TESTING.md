# Testes - WorkHub

## Comandos
- `npm run typecheck` — **OK**.
- `npm run lint` — **OK**.
- `npm run test` — **OK** (15 files, 62 tests).
- `npm run test:integration` — **OK** (3 files, 17 tests).
- `npm run test:e2e` — **OK** (12 tests, inclui security rate limit).
- `npm run build` — **OK**.

## Fase 7.3 (rate limit)
- `tests/unit/rate-limit.test.ts`: Memory provider (janela/remaining/reset/peek/isolamento), client IP confiável (Vercel/standard/none, inválido/ausente, IPv6/porta), masking, Upstash provider com módulo injetado (sliding eval, timeout), seleção de provider, fail-closed prod, fail-open/closed por política. **Implementado/Testado localmente**.
- `tests/unit/security-access.test.ts`: adaptado à nova interface de rate limit. **Implementado/Testado localmente**.
- `tests/e2e/security.spec.ts`: sobe app isolado com `WORKHUB_ACCESS_PASSWORD` + `RATE_LIMIT_PROVIDER=memory`, bloqueia após tentativas inválidas e exibe mensagem de retry. **Testado em navegador**.

## Fase 7.4.2 (backup/restore)
- `tests/unit/backup-manifest.test.ts`: validação Zod do manifesto v1, rejeição de hash/consistência inválidos. **Implementado/Testado localmente**.
- `tests/unit/backup-checksum.test.ts`: SHA-256 determinístico de buffer/arquivo. **Implementado/Testado localmente**.
- `tests/integration/backup.integration.test.ts`: snapshot SQLite seguro com integridade/SHA; dry-run padrão e bloqueio sem confirmação; bloqueio de `data/workhub.db`; restore em DB temporário com backup pré-restore; export lógico com todas as tabelas incluindo `storage_operations`; orquestrador gera manifesto/inventário e não sobrescreve; planner classifica faltas/órfãos/pendências. **Implementado/Testado localmente**.

## Cobertura existente relevante
- Access token versionado/expiração: `tests/unit/security-access.test.ts`. **OK**.
- Storage guard/compensação/rastreabilidade anexos: `tests/unit/storage.test.ts`, `tests/unit/attachments-service.test.ts`, `tests/integration/attachments.integration.test.ts`. **OK**.

## Limitações
- Sem teste contra Upstash real (credenciais/serviço externo não provisionado). **Dependente de validação externa**.
- Sem teste Turso/libsql HTTP real nem Blob real. **Dependente de validação externa**.
- Inventário de órfãos Blob real depende de `list` no provider Vercel Blob; não validado externamente. **Dependente de validação externa**.
- Não há rate limit em exports/downloads. **Pendente**.
