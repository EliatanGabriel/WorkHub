# Deploy - WorkHub

## Alvo
Vercel + Turso/libSQL + Vercel Blob + Upstash Redis (rate limit). Sem auth própria. **Não executado**.

## Checklist pré-deploy
- [ ] `WORKHUB_ACCESS_PASSWORD` forte; `WORKHUB_ACCESS_COOKIE_SECRET` forte.
- [ ] `RATE_LIMIT_PROVIDER=upstash` em produção.
- [ ] `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN` configurados (somente server env).
- [ ] `STORAGE_PROVIDER=vercel-blob` e `BLOB_READ_WRITE_TOKEN`.
- [ ] `DATABASE_URL`/`DATABASE_AUTH_TOKEN` Turso.
- [ ] `NODE_ENV=production`.
- [ ] Migrations aplicadas em ambiente de homologação antes de produção.
- [ ] Validar FK em Turso/libsql HTTP.
- [ ] Validar upload/download/delete Blob e política de acesso.
- [ ] Validar rate limit distribuído com credenciais Upstash reais.
- [ ] Validar backup/restore Turso + Blob em ambiente isolado (sem usar `data/workhub.db`).
- [ ] Deployment Protection no Preview.

## Variáveis
| Variável | Obrigatória prod | Notas |
|---|---:|---|
| `DATABASE_URL` | sim | Turso/libsql |
| `DATABASE_AUTH_TOKEN` | normalmente sim | Turso |
| `WORKHUB_ACCESS_PASSWORD` | sim | fail-closed sem ela |
| `WORKHUB_ACCESS_COOKIE_SECRET` | recomendado | segredo HMAC |
| `STORAGE_PROVIDER` | sim | `vercel-blob` |
| `BLOB_READ_WRITE_TOKEN` | sim | Blob |
| `RATE_LIMIT_PROVIDER` | sim | `upstash` em prod |
| `UPSTASH_REDIS_REST_URL` | sim | Upstash REST |
| `UPSTASH_REDIS_REST_TOKEN` | sim | Upstash REST |
| `RATE_LIMIT_TRUST_PROXY_MODE` | opcional | `vercel` padrão em Vercel |

## Limitações
- Se `DATABASE_URL`/`DATABASE_AUTH_TOKEN` estiverem ausentes ou inválidos, `instrumentation.ts` registra o erro e mantém o servidor no ar; rotas que dependem do DB continuarão falhando até a configuração ser corrigida.
- Upstash não provisionado/validado aqui. **Dependente de validação externa**.
- Rate limit em `/access` apenas; exports/downloads não limitados nesta fase. **Pendente**.
- Blob público + URL direta: risco conhecido. **Pendente**.
