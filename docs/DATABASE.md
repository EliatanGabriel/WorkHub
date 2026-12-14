# Database - WorkHub

## Motor
- Drizzle ORM + SQLite local / Turso libSQL. Config: `drizzle.config.ts`; client: `src/lib/db/client.ts`.

## Inicialização e FKs
- `ensureDbReady()` executa `PRAGMA foreign_keys = ON` e mantém promise singleton com reset em falha; `dbReady` exportado para compatibilidade. **Implementado/Testado localmente**.
- Testes/helpers aguardam `dbReady`/`ensureDbReady()`. **Implementado/Testado localmente**.
- **Limitação**: comportamento de `PRAGMA foreign_keys` em Turso/libsql HTTP e persistência por conexão/request não foi validado com credencial real. Não declarar garantia em produção sem teste real. **Dependente de validação externa**.

## Migrations (não modificar antigas; append-only)
- `0000_blushing_loa.sql` — auth/system.
- `0001_warm_lady_ursula.sql` — projetos, demandas, checklists, histórico, anexos.
- `0002_material_jane_foster.sql` — QA.
- `0003_equal_micromax.sql` — organização.
- `0004_storage_operations.sql` — tabela `storage_operations` para rastreabilidade de storage (sem alterar tabelas existentes). **Criada/Aplicada em bancos de teste via drizzle-kit migrate**.

## Planejamento de projetos
- Tabelas novas (migração append-only): `project_strategies`, `project_architectures`, `project_technologies`, `project_modules`, `project_features`, `project_data_models`, `project_stages`, `project_documents`, `project_adrs`. Todas com `project_id` referenciando `projects.id` (`cascade`) e índice por projeto. **Implementado**.
- Campos adicionados em `projects`: `problem`, `main_objective`, `target_audience`, `project_type`, `business_model` (todos nullable). **Implementado**.
- Relacionamentos: projeto -> estratégia/arquitetura/modelo (1:1) e tecnologias/módulos/funcionalidades/etapas/documentos/ADRs (1:N). **Implementado**.
- Progresso de planejamento é calculado no service a partir do preenchimento das seções e contagens, sem coluna materializada. **Implementado**.

## Contrato de anexos
- `attachments.entity_type`: `project|demand|test_result|task|note` (schema). **Implementado**.
- Validação/actions/UI aceitam o mesmo conjunto e verificam existência da entidade antes do upload. **Implementado/Testado localmente**.
- Migração destrutiva não realizada. **Conforme**.

## Rastreabilidade de storage (`storage_operations`)
- Campos: `id`, `operation_type` (UPLOAD/DELETE), `status` (PENDING_UPLOAD/PENDING_DELETE/COMPLETED/FAILED), `attachment_id`, `entity_type`, `entity_id`, `storage_path`, `provider`, `error_message`, `details` JSON, `created_at`, `updated_at`, `completed_at`. **Implementado/Testado localmente**.
- Índices: `status`, `attachment_id`, `storage_path`. **Implementado**.
- Não armazena segredos nem conteúdo de arquivo. **Implementado**.
- Não é transacional com o storage remoto; registra estado para conciliação. **Limitação documentada**.

## Backup/restore (Fase 7.4.2)
- `db:backup`: usa o orquestrador e gera manifesto `BackupManifest v1` válido (DB + export lógico + inventário). Para origem local, usa `VACUUM INTO`, validação de integridade, SHA-256 e diretório exclusivo. Bloqueia `data/workhub.db` por padrão. **Implementado/Testado localmente**.
- `db:restore`: dry-run padrão, `--execute --confirm=RESTORE` obrigatório, checksum quando manifesto, integridade, backup pré-restore, bloqueio de `data/workhub.db`, tratamento WAL/SHM. **Implementado/Testado localmente**.
- `db:export`: export lógico versionado (`formatVersion=1`) com todas as tabelas do schema, metadados de migration/journal, contagens e SHA-256. Não substitui backup de binários. **Implementado/Testado localmente**.
- Orquestrador/manifesto/planner: `src/lib/backup/*`, manifesto Zod v1, inventário de anexos por `storagePath`, detecção de órfãos/ausentes/pendências. **Implementado/Testado localmente**.
- Turso produção: `db:backup --origin=turso` gera export lógico remoto com manifesto `partial`; não há restore binário direto. Use procedimento oficial Turso para DR completo. **Dependente de validação externa**.
- Tabelas multi-escrita (anexos, QA→bug, demandas, checklists) usam transações Drizzle/libSQL para manter metadados/histórico atômicos. **Implementado**.
- `instrumentation.ts` registra falha de inicialização do DB e permite que o servidor continue; erros de DB continuam sendo reportados nas rotas que dependem dele. **Implementado**.

## Remoção dos espaços Pessoal e Finanças (migration 0025)
- Migration `0025_remove_personal_finance_spaces.sql` remove 36 tabelas: `personal_*` (9), `growth_*` (15), `finance_*` (11) e `saved_links`. **Implementado**.
- Limpeza prévia na mesma migration: eventos e calendário `calendar-personal-life`, linhas órfãs em `space_settings` (`personal`/`finance`) e renomeação do calendário padrão `calendar-personal` para "Trabalho". **Implementado**.
- Mantidos: `work_notes`, `activity_reports` e `space_settings` (apenas espaço `work`). **Implementado**.
