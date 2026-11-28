# Desenvolvimento - WorkHub

## Setup
```bash
npm install
cp .env.example .env.local
npm run db:migrate
npm run dev
```

## Scripts
- `npm run dev` / `build` / `start`
- `npm run lint` / `typecheck`
- `npm run test` / `test:integration` / `test:e2e`
- `npm run db:generate` / `db:migrate` / `db:push` / `db:studio`
- `npm run db:backup` / `db:restore -- <file>` / `db:export`

## Env principal
- `DATABASE_URL`, `DATABASE_AUTH_TOKEN` — SQLite local ou Turso.
- `WORKHUB_ACCESS_PASSWORD`, `WORKHUB_ACCESS_COOKIE_SECRET` — proteção simples opcional.
- `STORAGE_PROVIDER=local|vercel-blob`, `BLOB_READ_WRITE_TOKEN`.

## Convenções
- Não modificar migrations aplicadas; criar incremental.
- Sem login/cadastro; não assumir sessão de usuário.
- Server Actions devem chamar `assertAccess()` quando proteção ativa.
- Anexos sempre via `StorageProvider` e metadados em `attachments`.

## Validação antes de concluir mudanças
```bash
npm run db:generate
npm run db:migrate
npm run typecheck
npm run lint
npm run test
npm run test:integration
npm run build
npm run test:e2e
```
