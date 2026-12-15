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

## Planejamento de projetos (Fase 8)
- `src/modules/project-planning/*`: service/actions para dados gerais, estratégia, arquitetura, tecnologias, módulos/funcionalidades, modelagem, cronograma, documentos e ADRs. **Implementado**.
- `src/components/project-planning/*`: dashboard com abas, formulários secionados e gestores inline (criar/editar/excluir com confirmação), incluindo carregamento sob demanda de 10 etapas sugeridas. **Implementado**.
- Rotas: `/projects/planning` (lista e indicadores), `/projects/planning/new` (cadastro), `/projects/planning/[id]` (dashboard por projeto). **Implementado**.
- Reuso: tabela `projects` para dados compartilhados; `assertAccess()`, `logActivity()`, `revalidatePath()` e componentes `ui/*`/`shared/form-parts`. **Conforme**.
- Limitação: o WorkHub não possui sessão por usuário (`assertAccess()` é no-op e o gate é senha compartilhada via proxy). A autorização por usuário depende de autenticação real (Better Auth) e não é garantida por este módulo. **Pendente**.

## Espaços (remoção de Pessoal/Finanças)
- Único espaço restante: **Trabalho** (`src/lib/spaces.ts` com `SPACE_IDS = ["work"]`). **Implementado**.
- Removidos rotas/módulos/componentes de Organização Pessoal (`/personal`), Desenvolvimento pessoal (`/growth`) e Finanças (`/finance`), incluindo APIs `/api/finance/*` e cron de recorrência financeira. **Implementado**.
- Dashboard geral e sidebar passaram a operar somente com o espaço Trabalho (métricas, pendências e atividades). **Implementado**.
- Tabelas removidas via migration `0025_remove_personal_finance_spaces.sql` (36 tabelas `personal_*`/`growth_*`/`finance_*`/`saved_links`), com limpeza do calendário pessoal (`calendar-personal-life`) e de `space_settings` órfãos. **Implementado**.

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

## Integração entre módulos (Etapa 4)
- **Projeto como hub** (`/projects/[id]`): seções Visão geral, Planejamento, Tarefas, Demandas, QA, Versões, Documentos e Atividade reusam os services existentes; navegação por âncoras, estados vazios por seção.
- **Fonte de verdade temporal:** macroplanejamento em `project_stages` (planejamento); execução em `tasks`/`milestones`/`demands`; eventos em `calendar_events`. O **Gantt unifica** essas fontes como leitura (inclui etapas com `type=STAGE`, deep-link `?tab=schedule`) — nenhuma cópia paralela é criada. Dependências exibidas são as de `task_dependencies` (sem invenção automática).
- **Demandas por tipo:** BUG → `/bugs/[id]` (com `bug_details`); demais tipos → `/demands/[id]` (página completa com edição/exclusão/anexos). Helper único `demandHref` em `src/lib/demands.ts`; `/demands/[id]` redireciona BUGs apenas para trás (links genéricos seguros).
- **Workflows operacionais:** `workflow_stages` (escopo global ou por projeto; DEMAND/TASK) com FKs `demands.workflow_stage_id`/`tasks.workflow_stage_id` (migration 0026). Kanban de bugs usa as etapas como colunas quando configuradas; mover sincroniza o status legado (final→CONCLUIDA/FECHADO, primeira→A_FAZER/ABERTO, demais→EM_ANDAMENTO/EM_DESENVOLVIMENTO). Excluir etapa limpa as referências antes do delete.
- **Templates por tipo:** PROJECT→projeto (com campos gerais), DEMAND→demanda do tipo do payload (BUG com detalhes), TEST_PLAN→plano QA, TEST_CASE→caso QA (exige plano), CHECKLIST→itens em release (com `versionId`) ou tarefa com checklist. Tipo sem destino lança erro claro (sem fallback genérico).
- **Conversões com rastreabilidade idempotente:** ideia→demanda, inbox→tipo correspondente (tarefa/ideia/evento/documento/nota), feature do planejamento→tarefa/demanda — marcadas por origem (`Origem: ideia <id>`, `Origem planejamento: feature <id>`, `convertedEntity*` no inbox); repetir a ação retorna o registro já criado.
- **QA:** execução em lote nasce EM_ANDAMENTO com progresso real (recálculo a cada registro de resultado; conclui ao executar todos); bug de QA nasce com `bug_details` + histórico (mesma representação do fluxo de bugs).

## Robustez e performance (Etapa 5)
- **Índices (migration 0027):** `demands(type,due_date)`, `qa_cases(priority,status)`, `attachments(storage_path)`, `projects(status,updated_at)`, `project_versions(project_id)` — conforme filtros/ordenações auditados. Sem outras migrations nesta etapa.
- **Diagnóstico de integridade:** `scripts/diagnose-integrity.ts` (somente leitura: anexos órfãos/sem arquivo, bugs sem `bug_details`, referências de workflow pendentes/de outro projeto, progresso de runs QA, operações de storage pendentes) e `scripts/repair-integrity.ts` (dry-run por padrão; `--apply` cria `bug_details`+histórico para bugs legados sem detalhes).
- **Séries temporais do `/work`:** mantidas especializadas em `dashboard/service.ts` (séries criadas/concluídas por período + comparativos) — são visões por período, não os headlines compartilhados; os headlines vêm exclusivamente da camada `metrics` (Etapa 3). Não migrar sem ganho real para não duplicar a camada.
- **Workflows em boards mistos:** colunas vêm das etapas do escopo (projeto filtrado ou globais); bug com etapa de outro projeto cai para correspondência por nome do status (`resolveWorkflowStageId` em `src/lib/workflows.ts`), nunca para a etapa alheia.
- **Consultas:** exceções de calendário filtradas pelas recorrências carregadas; eventos do calendário filtrados por intervalo no SQL; códigos de caso QA com retry em colisão de unicidade.

## Inteligência operacional (Etapa 6)
- **Central de prioridades** (`src/modules/priorities/service.ts`, página `/priorities`): itens de tarefas abertas, demandas abertas (bugs por status efetivo), etapas vencidas/próximas e execuções QA reprovadas/bloqueadas (30d). Pontuação determinística 0–100: base pela prioridade cadastrada (URGENTE 40, CRITICA 35, ALTA 25, MEDIA 12, BAIXA 5) + atraso 30 / vence hoje–3d 15 / vence em 7d 8 + sem atualização 14d+ 12 + severidade CRITICAL 10/HIGH 5 + QA reprovado 20/bloqueado 15 (piso 45/38). Níveis: >=60 crítico, >=35 alto, >=18 médio. A prioridade original é exibida separada da calculada; cada item lista seus motivos.
- **Saúde de projetos** (`getProjectHealth`/`listProjectHealth` em `src/modules/metrics/service.ts`): começa em 100 e subtrai penalidades com tetos — etapas atrasadas 10/cada (teto 30), gap de cronograma 10 (planejado−realizado >30pp com >=3 etapas), bugs URGENTE/CRITICA abertos 8/cada (24), severidade CRITICAL 6/cada (18), tarefas atrasadas 2/cada (20), demandas atrasadas 3/cada (15), QA reprovado/bloqueado 30d 4/cada (12), projeto vencido 15, inatividade >30d 10. Níveis: >=80 saudável, >=55 atenção, <55 crítico; **sem atividade vinculada = "Sem dados" (score null)**, nunca crítico automático. Exibida na listagem (badge), no hub do projeto (fatores detalhados) e no Assistente.
- **Histórico/changelog:** `/work/activity` filtra por tipo de entidade e omite logs técnicos (system/webhook); hub do projeto mantém atividade por entidade; releases ganham resumo derivado dos vínculos (bugs resolvidos/abertos, QA, checklist) em leitura — o changelog editável segue oficial.
- **Automações:** página `/automations` reutiliza o painel/engine existentes (sem mecanismo paralelo), com descrição legível de condições/ações por regra (`describeAutomation`) e falhas visíveis no histórico.
- **Assistente:** intents novas de prioridades, risco/saúde, sem atividade e projeto específico (por nome) sobre as camadas centrais, com links; sem IA generativa.
