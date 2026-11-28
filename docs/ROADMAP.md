# WorkHub Roadmap

## Fase 1 — Fundação (concluída base)
- [x] Inspeção do ambiente e baseline Next.js
- [x] Estrutura modular (`src/app`, `src/modules`, `src/lib`, `src/components`)
- [x] Tailwind/shadcn/ui, tema dark/light, layout workspace
- [x] Drizzle + SQLite/libSQL, migration inicial, bootstrap de usuário
- [x] Better Auth (email/senha, signup desabilitado), proteção de rotas
- [x] Rotas base dos módulos e placeholders funcionais
- [x] Lint, typecheck, build

## Fase 2 — Projetos e Demandas (concluída)
- [x] CRUD projetos com persistência e validação
- [x] CRUD demandas, checklists, histórico, anexos reais
- [x] Kanban com drag-and-drop persistente
- [x] Filtros/listas/detalhes, busca, ordenação e vínculo projeto↔demandas

## Fase 3 — Central de QA (concluída)
- [x] Planos, suítes, casos, execuções, resultados
- [x] Evidências e histórico imutável por execução
- [x] Criação de bug a partir de teste reprovado com rastreabilidade

## Fase 4 — Organização (concluída)
- [x] Tarefas, categorias, checklist e filtros
- [x] Calendário mensal/semanal/diário com eventos e tarefas por prazo
- [x] Base de conhecimento Markdown, favoritos/arquivo, busca e vínculo com projetos

## Fase 5 — Dashboard e Relatórios (concluída)
- [x] Indicadores reais no dashboard (projetos, demandas, QA, organização, atividades)
- [x] Central de relatórios com filtros e gráficos
- [x] Exportação CSV respeitando filtros
- [x] Base de conhecimento com Markdown (entregue na Fase 4)

## Fase 6 — Estabilização (em validação)
- [x] Testes unitários/integração/E2E adicionados
- [x] Segurança por camada (proxy/actions/APIs/anexos/headers)
- [x] Backup/restore/export scripts e documentação
- [x] Preparação Vercel + Turso + storage provider remoto
- [ ] Execução completa e correção de todos os fluxos E2E críticos em ambiente CI/local final
