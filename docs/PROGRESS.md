# WorkHub Progress

## Fase 1 — Fundação (2026-11-27)
- Baseline Next 16/React 19/TS/Tailwind 4/shadcn, Drizzle+libSQL, layout workspace, rotas base, Better Auth tabelas compatíveis, lint/typecheck/build OK. Migração `0000_blushing_loa.sql`. **Implementado/Testado localmente**.

## Fase 2 — Projetos e Demandas (2026-11-27)
- CRUD projetos/demandas/checklists/histórico/anexos reais, Kanban DnD persistente, filtros/busca/ordenação, vínculos projeto↔demanda. Migração `0001_warm_lady_ursula.sql`. **Implementado/Testado localmente**.

## Fase 3 — Central de QA (2026-11-27)
- Planos/suítes/casos/execuções append-only, evidências por anexos `test_result`, bug gerado de execução reprovada com confirmação e prevenção de duplicidade. Migração `0002_material_jane_foster.sql`. **Implementado/Testado localmente**.

## Fase 4 — Organização Pessoal (2026-11-27)
- Tarefas/categorias/checklists, calendário mensal/semanal/diário, eventos e tarefas por prazo (consulta), base de conhecimento Markdown/favoritos/arquivo/busca/vínculo projeto. Migração `0003_equal_micromax.sql`. **Implementado/Testado localmente**.

## Fase 5 — Dashboard e Relatórios (2026-11-28)
- Dashboard gerencial real; relatórios projetos/demandas/QA/produtividade com filtros por querystring; taxa QA correta; export CSV UTF-8 com BOM respeitando filtros; logging best-effort em `activity_logs`. **Implementado/Testado localmente**.

## Fase 6 — Estabilização e preparação para produção

**Status: Estabilização local concluída — homologação externa pendente.**

### Concluído
- Suíte de testes unitários: 29 testes aprovados.
- Testes de integração: 13 testes aprovados.
- Suíte E2E: 11 testes aprovados (inclui auditoria responsiva).
- Testes responsivos: 6 testes aprovados.
- Typecheck, lint e build aprovados.
- Correções de segurança e regressões implementadas.
- Auditoria responsiva nas resoluções desktop, tablet e mobile.
- Isolamento do banco de testes confirmado (`data/e2e.db`, DBs de integração isolados; `data/workhub.db` não utilizado).
- Documentação técnica atualizada.

### Pendências
- Análise e resolução compatível das quatro vulnerabilidades moderate.
- Implementação de rate limit compartilhado para produção.
- Validação real do Turso.
- Validação real do Vercel Blob.
- Configuração de proteção externa de acesso.
- Homologação em ambiente Preview.
- Testes de backup e restauração no ambiente de produção isolado.

### Decisão
A implementação e estabilização local foram aprovadas. A publicação em produção permanece bloqueada até a conclusão das validações externas e dos requisitos de segurança.

### Detalhe da auditoria (28/11/2026)

### Status por item
| Item | Implementado | Testado localmente | Testado com banco real | Testado em navegador | Dependente externo/credenciais | Pendente |
|---|---:|---:|---:|---:|---:|---:|
| Senha compartilhada/cookie HttpOnly assinado | Sim | Sim | N/A | Sim (fluxos via proxy/app) | Config Vercel/segredos prod | Não |
| Proxy fail-closed em prod sem senha | Sim | Sim | N/A | N/A | Config prod | Não |
| `assertAccess()` em Server Actions | Sim | Sim | N/A | Sim (fluxos E2E) | Não | Não |
| Proteção `/api/files` e `/api/reports/export` | Sim | Sim | N/A | Sim (download/CSV E2E) | Não | Não |
| Rate limit `/access` (10/10min/IP, in-memory) | Sim | Sim | N/A | N/A | Limite distribuído em infra | Parcial |
| Hardening anexos/path traversal/metadados | Sim | Sim | Sim | Sim | Não | Não |
| Vercel Blob provider | Sim | Sim (código) | N/A | N/A | `BLOB_READ_WRITE_TOKEN` | Sim |
| DB `PRAGMA foreign_keys=ON` | Sim | Sim | Sim | N/A | Não | Não |
| Scripts backup/restore/export | Sim | Sim | Sim | N/A | Turso/prod equivalente | Parcial |
| Integração DB/migrations/FKs/QA dedupe | Sim | Sim | Sim | N/A | Não | Não |
| Integração anexos/backup/restore | Sim | Sim | Sim | N/A | Não | Não |
| E2E críticos completos | Sim | Sim | Sim (SQLite isolado) | Sim | Não | Não |
| Responsividade 1440/768/390 | Sim | Sim | N/A | Sim | Não | Não |
| Headers segurança | Sim | Sim | N/A | N/A | Não | Não |
| `npm audit` vulnerabilidades | Parcial | Sim | N/A | N/A | Decisão upgrade drizzle-kit | Sim |
| Turso real/migração real | Parcial (docs/scripts) | N/A | N/A | N/A | Credenciais/autorização | Sim |
| Deploy Vercel/Deployment Protection | Não executado | N/A | N/A | N/A | Conta/config externa | Sim |

### Correções desta auditoria
- Corrigidos E2E críticos: QA bug flow (seletores, confirmação, resultado), download de anexo por request, organização (calendário/data, nota/favorito). **Implementado/Testado em navegador**.
- Corrigido overflow responsivo: `SidebarInset` com `min-w-0`; busca do header oculta abaixo de `lg`. Adicionada auditoria Playwright de overflow em rotas principais (1440x900, 768x1024, 390x844). **Implementado/Testado em navegador**.
- Corrigido open redirect em `/access` (`next` deve iniciar com `/` e não `//`). **Implementado/Testado localmente**.
- Endurecido fail-closed em produção sem `WORKHUB_ACCESS_PASSWORD` em proxy, APIs e helper de acesso. **Implementado/Testado localmente**.
- Corrigido layout aninhado `<main>` (hydration warning) em `src/app/(workspace)/layout.tsx`. **Implementado/Testado em navegador**.
- Segurança de dependência: override `@vercel/cli-config`->`zod@^4.6.7` aplicado com `npm install --legacy-peer-deps`; vulnerabilidades caíram de 8 para 4 moderate (cadeia dev `drizzle-kit/@esbuild-kit/esbuild`). `npm audit fix --force` não aplicado. **Parcial**.

### Validação executada
- `npm run typecheck` — OK
- `npm run lint` — OK
- `npm run test` — OK (12 files, 29 tests)
- `npm run test:integration` — OK (3 files, 13 tests)
- `npm run test:e2e` — OK (11 tests passed)
- `npm run build` — OK
- `npm audit` — 4 moderate restantes (cadeia drizzle-kit/esbuild dev)

### Pendências bloqueantes para declarar Fase 6 100% concluída
- **Vulnerabilidades dev restantes**: cadeia `drizzle-kit` -> `@esbuild-kit/*` -> `esbuild<=0.24.2` (4 moderate). Correção forçada sugere downgrade breaking de drizzle-kit; exige decisão/upgrade compatível dedicada.
- **Validação externa não executada**: Vercel Blob real (upload/download/delete com token), Turso real, migração real, Deployment Protection/Vercel envs/deploy.
- **Rate limit distribuído**: atual é in-memory por processo; aceitável para uso pessoal local/single instance, limitado em serverless multi-instância.

### Conclusão honesta
Fase 6 **não está 100% concluída**. Está tecnicamente estabilizada para ambiente local isolado: qualidade, integração real, E2E críticos e responsividade principal passaram. Permanecem pendências externas (Turso/Vercel Blob/deploy/proteção edge) e 4 vulnerabilidades moderate em tooling de desenvolvimento sem correção compatível aplicada.

## Fase 7.2 — Hardening de Código Pré-Infraestrutura (28/11/2026)

### Status
**Parcialmente concluída localmente** — correções locais implementadas e validadas; homologação/produção continuam bloqueadas por dependências externas e pendências de infra.

### Implementado/Testado localmente
- **Proxy/security desacoplado**: criado `src/lib/security/access-core.ts` com Web Crypto HMAC-SHA256, comparação timing-safe, `sanitizeNextPath`, config/env pura; `src/proxy.ts` usa apenas access-core; `src/lib/security/access.ts` mantém integração server-side (`cookies/next headers`). **Implementado/Testado localmente**.
- **Guarda de storage em produção**: `getStorageProvider()` falha se `NODE_ENV=production` e `STORAGE_PROVIDER=local` (ou default); `vercel-blob` exige `BLOB_READ_WRITE_TOKEN`. **Implementado/Testado localmente**.
- **Consistência anexos**: upload verifica entidade existente, insere DB após storage, compensa storage em falha de DB e expõe falha de compensação; delete remove metadado antes do storage, é idempotente para metadado ausente e expõe falha de remoção de storage após remoção do metadado. **Implementado/Testado localmente/Testado com banco real**.
- **Contrato de anexos unificado**: validação/actions/UI aceitam `project|demand|test_result|task|note`, alinhado ao schema; upload rejeita entidade inexistente. **Implementado/Testado localmente**.
- **DB init**: `ensureDbReady()` singleton com reset em erro; `dbReady` mantido para compatibilidade. **Implementado/Testado localmente**.

### Testes novos
- Unit: access-core/proxy logic, storage prod guard, compensação/idempotência de anexos.
- Integração: anexos com DB real isolado, validação de entidade/tipo/tamanho/MIME/traversal/idempotência.

### Validação executada
- `npm run typecheck` — OK
- `npm run lint` — OK
- `npm run test` — OK (14 files, 44 tests)
- `npm run test:integration` — OK (3 files, 14 tests)
- `npm run test:e2e` — OK (11 tests)
- `npm run build` — OK

### Dependente de validação externa
- Garantia de `PRAGMA foreign_keys` em Turso/libsql HTTP.
- Vercel Blob real com `BLOB_READ_WRITE_TOKEN`; política de acesso public/private e risco de URL pública.
- Rate limit distribuído para serverless.
- Backup/restore Turso + Blob.
- Deployment Protection/homologação Preview.

### Pendente
- 4 moderate em cadeia dev `drizzle-kit/@esbuild-kit/esbuild` (correção breaking não aplicada).
- Reconciliação operacional de órfãos de storage remoto.
- Definição/validação final de acesso privado para blobs.

## Fase 7.2 — Correções finais (28/11/2026)

### Status
**Parcialmente concluída localmente** — ajustes de segurança/consistência aplicados e validados localmente; pendências externas e de infra permanecem.

### Implementado/Testado localmente
- **Expiração criptográfica do cookie**: token versionado (`v=1`) com `exp` Unix, payload base64url assinado por HMAC-SHA256 sobre `payload.password`; verificação rejeita token expirado, adulterado, malformado, versão desconhecida, legado sem expiração, senha/segredo alterados. `maxAge` do cookie e `exp` sincronizados (30 dias). **Implementado/Testado localmente**.
- **Rastreabilidade de storage**: nova tabela `storage_operations` via migration append-only `0004_storage_operations.sql`; upload/delete registram PENDING/COMPLETED/FAILED com `operationType`, `status`, `attachmentId`, entidade, `storagePath`, `provider`, `errorMessage`, `details`, timestamps; sem segredos/conteúdo. **Implementado/Testado localmente/Testado com banco real**.
- **Consulta de reconciliação**: `listStorageOperations({pendingOnly:true})` e `getStorageOperationById`. **Implementado/Testado localmente**.

### Validação executada
- `npm run typecheck` — OK
- `npm run lint` — OK
- `npm run test` — OK (14 files, 49 tests)
- `npm run test:integration` — OK (3 files, 16 tests)
- `npm run test:e2e` — OK (11 tests)
- `npm run build` — OK

### Limitações/pendências
- Token legado invalidado (usuários precisarão reautenticar). **Consequência documentada**.
- Storage remoto e DB não transacionais; rastreabilidade existe, reconciliação automática não. **Pendente**.
- FK Turso/libsql HTTP, Vercel Blob real, rate limit distribuído, backup/restore remoto, 4 moderate dev deps. **Pendente/Dependente de validação externa**.


## Fase 7.2 — Correção final de rastreabilidade de upload (28/11/2026)

### Status
**Parcialmente concluída localmente** — ordem do upload corrigida para rastreabilidade antes da escrita no storage; validações locais OK; pendências externas/infra permanecem.

### Implementado/Testado localmente
- Upload agora: valida/checa entidade -> gera `storagePath/fileName` determinísticos -> cria `storage_operations` PENDING_UPLOAD -> salva no storage com `storagePath` fornecido -> insere metadado DB -> marca COMPLETED. Falha ao criar operação impede escrita no storage; falha no storage marca FAILED; falha DB compensa storage e marca FAILED (compensation completed/failed). **Implementado/Testado localmente**.
- `StorageProvider.save` aceita `storagePath/fileName` opcionais; local/vercel-blob respeitam caminho antecipado. **Implementado/Testado localmente**.
- Testes unitários/integrados cobrem ordem PENDING_UPLOAD antes do save, bloqueio por falha de criação de operação, falha de storage, preservação de `storagePath`, interrupção simulada com PENDING_UPLOAD rastreável. **Implementado/Testado localmente/Testado com banco real**.

### Validação executada
- `npm run typecheck` — OK
- `npm run lint` — OK
- `npm run test` — OK (14 files, 52 tests)
- `npm run test:integration` — OK (3 files, 17 tests)
- `npm run test:e2e` — OK (11 tests)
- `npm run build` — OK

## Fase 7.3 — Rate Limit Distribuído (28/11/2026)

### Status
**Implementado e validado localmente (arquitetura distribuída preparada)** — Upstash provider e seleção por env implementados; validação real com credenciais Upstash/ambiente Vercel permanece externa.

### Implementado/Testado localmente
- Módulo `src/lib/security/rate-limit/`: `types`, `policies`, `client-ip`, `memory`, `distributed-upstash`, `index`.
- Política `access_login`: 10 tentativas inválidas / 10 min, sliding window, fail-closed, timeout 400ms.
- `MemoryRateLimitProvider` para dev/test com peek/cleanup oportunista; rejeitado em produção.
- `UpstashRateLimitProvider` com Redis REST `EVAL` (sliding window ZSET), namespace `workhub:rl:v1`, timeout curto, módulos injetáveis para teste.
- `getTrustedClientIp`: valida IPv4/IPv6, modos `vercel|standard|none`, não confia cegamente em forwarded headers; IP ausente/inválido => `unknown`.
- `/access` integrado: reserva atômica antes da senha; senha incorreta mantém consumo; senha correta libera reserva; falha de release nega login (fail-closed). Logs estruturados sem segredos/IP completo.
- Env/config: `RATE_LIMIT_PROVIDER`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `RATE_LIMIT_TRUST_PROXY_MODE`; `.env.example` atualizado.

### Testes
- Unit: `tests/unit/rate-limit.test.ts`, atualização `tests/unit/security-access.test.ts`.
- E2E: `tests/e2e/security.spec.ts` (app isolado, password+memory provider).

### Validação executada
- `npm run typecheck` — OK
- `npm run lint` — OK
- `npm run test` — OK
- `npm run test:integration` — OK
- `npm run test:e2e` — OK
- `npm run build` — OK

### Dependente de validação externa
- Upstash Redis real (credenciais, latência, comportamento distribuído, quotas/custos).
- Vercel env/proxy headers em produção.

### Limitações
- Concorrência distribuída real não exercitada contra Redis real.
- Rate limit não aplicado a exports/downloads/APIs autenticadas.
- 4 moderate dev deps pendentes.

## Fase 7.4.2 — Estrutura de Backup e Recuperação (28/11/2026)

### Status
**Implementado e validado localmente (base segura)** — manifesto, snapshot SQLite seguro, restore protegido, export lógico completo, inventário de anexos, orquestrador e restore planner implementados. Integrações reais Turso/Vercel Blob e DR externo permanecem pendentes.

### Implementado/Testado localmente
- `BackupManifest v1` com Zod: metadados, origem, escopo, migrations/journal hash, contagens por tabela, arquivos com SHA-256/tamanho, anexos, `storage_operations` pendentes/falhas, consistência e status.
- Backup SQLite seguro: `VACUUM INTO`, `PRAGMA integrity_check` origem/cópia, SHA-256, diretório exclusivo, manifesto. Bloqueia origem `data/workhub.db`.
- Restore SQLite protegido: dry-run padrão, `--execute --confirm=RESTORE`, checksum/manifesto quando disponível, integridade, backup pré-restore, bloqueio de `data/workhub.db`, remoção segura de WAL/SHM, validação pós-restore.
- Export lógico versionado (`formatVersion=1`): todas as tabelas do schema, metadados de migrations, contagens, SHA-256; não substitui backup de binários.
- Inventário de anexos: compara `attachments`, `storage_operations` e provider por `storagePath`; detecta presente/ausente/órfão/PENDING/FAILED; não apaga/modifica automaticamente. `LocalStorageProvider` ganhou `list/exists/stat` opcionais.
- Orquestrador: DB + export + inventário + checksums + manifesto em diretório exclusivo; falha parcial não marca completo.
- Restore planner: valida manifesto/checksums/integridade, classifica recuperabilidade, sem execução destrutiva.

### Testes
- Unit: `tests/unit/backup-manifest.test.ts`, `tests/unit/backup-checksum.test.ts`.
- Integration: `tests/integration/backup.integration.test.ts`.

### Validação executada
- `npm run typecheck` — OK
- `npm run lint` — OK
- `npm run test` — OK
- `npm run test:integration` — OK
- `npm run test:e2e` — OK
- `npm run build` — OK

### Dependente de validação externa / Pendente
- Snapshots/backups nativos Turso e restore para novo DB.
- Backup/restore real Vercel Blob e capacidades oficiais de listagem.
- Consistência DB+Blob sob escrita concorrente real.
- Criptografia em repouso, gestão de chaves, offsite, retenção automatizada.
- 4 moderate dev deps pendentes.
