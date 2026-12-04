# WorkHub

Sistema de gestão pessoal e profissional — projetos, demandas, QA, tarefas, calendário, base de conhecimento, metas, relatórios e mais.

## Stack

- **Framework:** Next.js 16 (App Router, Turbopack)
- **Database:** SQLite (dev) / Turso libSQL (prod)
- **ORM:** Drizzle ORM
- **Styling:** Tailwind CSS 4 + shadcn/ui
- **Storage:** Local (dev) / Vercel Blob (prod)
- **Auth:** Better Auth (legacy, acesso por senha simples)
- **Testing:** Vitest (unit/integration) + Playwright (E2E)

## Setup

```bash
# Clone
git clone https://github.com/EliatanGabriel/WorkHub.git
cd WorkHub

# Install
npm install

# Environment
cp .env.example .env.local
# Edit .env.local with your values

# Database
npm run db:migrate

# Dev server
npm run dev
```

## Scripts

| Script | Descrição |
|--------|-----------|
| `npm run dev` | Servidor de desenvolvimento (porta 3000) |
| `npm run build` | Build de produção |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |
| `npm run test` | Testes unitários (Vitest) |
| `npm run test:integration` | Testes de integração (Vitest) |
| `npm run test:e2e` | Testes E2E (Playwright) |
| `npm run test:all` | Unit + Integration |
| `npm run db:generate` | Gerar migrations Drizzle |
| `npm run db:migrate` | Executar migrations |
| `npm run db:push` | Push schema para o banco |
| `npm run db:studio` | Drizzle Studio (GUI) |
| `npm run db:backup` | Backup do banco |
| `npm run db:restore` | Restaurar backup |
| `npm run db:export` | Exportar dados lógicos |

## Backup e Restore

```bash
# Criar backup
npm run db:backup -- backups --origin=local

# Planejar restauração (dry-run)
npm run db:restore -- backups/<backup-id> --dry-run

# Restaurar (requer confirmação)
npm run db:restore -- backups/<backup-id> --confirm RESTORE
```

## Estrutura do Projeto

```
src/
├── app/                    # Next.js App Router
│   ├── (workspace)/        # Páginas autenticadas
│   ├── api/                # API routes (cron, files, etc.)
│   └── access/             # Página de acesso
├── components/
│   ├── layout/             # Sidebar, Header
│   ├── ui/                 # shadcn/ui components
│   └── tutorial/           # Caixa de tutorial
├── lib/
│   ├── backup/             # Módulo de backup/restore
│   ├── db/                 # Drizzle ORM + schema
│   ├── storage/            # Local / Vercel Blob
│   └── validations/        # Zod schemas
├── modules/                # Lógica de negócio por domínio
└── components/             # Componentes reutilizáveis
tests/
├── unit/                   # Testes unitários (Vitest)
├── integration/            # Testes de integração (Vitest)
└── e2e/                    # Testes E2E (Playwright)
```

## Deploy (Vercel)

O projeto está configurado para deploy na Vercel. Os crons rodam na Vercel:
- `/api/cron/backup` — backup diário às 06:00 UTC
- `/api/cron/automations` — execução de automações diária às 07:00 UTC (limite do plano Hobby da Vercel)

Variáveis de ambiente necessárias em produção:
- `DATABASE_URL` — URL do Turso
- `DATABASE_AUTH_TOKEN` — Token do Turso
- `STORAGE_PROVIDER=vercel-blob`
- `BLOB_READ_WRITE_TOKEN` ou `BLOB_STORE_ID`
- `CRON_SECRET` — Segredo para autenticação dos crons
- `RATE_LIMIT_PROVIDER=upstash`
- `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`
- `WORKHUB_AUTOMATIONS_ENABLED=true` — opcional; também pode ser ativado em Configurações → Agendamento de automações
- `WORKHUB_ACCESS_PASSWORD` — opcional; ativa a tela de login por senha para páginas e APIs
- `WORKHUB_ACCESS_COOKIE_SECRET` — opcional; segredo do cookie de acesso
- `RESEND_API_KEY` e `NOTIFICATIONS_FROM_EMAIL` — opcionais; envio de notificações por e-mail
- `PUSH_WEBHOOK_URL` — opcional; destino de notificações push via webhook

## Licença

Privado.