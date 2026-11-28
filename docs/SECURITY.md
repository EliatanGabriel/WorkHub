# Segurança - WorkHub

## Modelo
- Sistema pessoal, **sem login/cadastro multiusuário**.
- Proteção opcional por senha compartilhada (`WORKHUB_ACCESS_PASSWORD`) com cookie HttpOnly assinado. **Implementado/Testado localmente**.

## Controles
- **Proxy edge-safe (`src/proxy.ts`)**: usa `src/lib/security/access-core.ts` (Web Crypto HMAC-SHA256, sem `next/headers`, sem `node:crypto`) para validar cookie; redireciona para `/access`; fail-closed em produção sem senha. **Implementado/Testado localmente**.
- **Token de acesso versionado**: payload `v=1` + `exp` (Unix seconds), base64url, HMAC-SHA256 sobre `payload.password`; rejeita expirado/malformado/versão desconhecida/legado/assinatura inválida/senha ou segredo alterados. `maxAge` cookie sincronizado com `exp` (30d). **Implementado/Testado localmente**.
- **Access core**: comparação timing-safe, `sanitizeNextPath` bloqueia open redirect. **Implementado/Testado localmente**.
- **Rate limit `/access` (Fase 7.3)**: módulo `src/lib/security/rate-limit/*` com interface `RateLimitProvider`, políticas nomeadas, provider `memory` (dev/test) e `upstash` (produção). Política `access_login`: 10 tentativas inválidas / 10 min, **sliding window**, `failMode=closed`, timeout 400ms. **Implementado/Testado localmente; Dependente de validação externa com Upstash real**.
  - **Consumo**: `peek` antes da senha; senha incorreta consome via `check`; senha correta **não** consome tentativa de falha. 
  - **Identificação de cliente**: `getTrustedClientIp` valida IPv4/IPv6, considera `RATE_LIMIT_TRUST_PROXY_MODE` (`vercel|standard|none`); em Vercel prefere `x-real-ip`, fallback primeiro `x-forwarded-for` válido; modo `none` ignora headers; IP ausente/inválido usa chave `unknown` (restritiva). Não confia cegamente em header arbitrário.
  - **Falha de provider**: `access_login` é **fail-closed**. Erro/timeout/indisponibilidade retorna bloqueio controlado (`error=unavailable`), sem expor detalhes internos. Logs estruturados: `rate_limit_blocked`, `rate_limit_provider_error`, `rate_limit_provider_unavailable`; IP mascarado, sem senha/cookie/token/credenciais.
  - **Produção**: exige `RATE_LIMIT_PROVIDER=upstash` e credenciais Upstash; `memory` rejeitado em produção.
- **Server Actions/APIs sensíveis**: `assertAccess()` em actions de domínio; `/api/files` e `/api/reports/export` validam acesso e falham fechado em produção sem senha. Rate limit não aplicado a downloads/exports nesta etapa. **Implementado/Testado localmente**.
- **Cookie**: HttpOnly, `sameSite=lax`, `path=/`, `secure` em produção, `maxAge=30d`. **Implementado/Testado localmente**.
- **Anexos/storage**: validação MIME/tamanho, path normalizado, anti-traversal, download mediado por metadado DB, headers `nosniff`/`private,no-store`; guard prod contra storage local; `storage_operations` para rastreabilidade. **Implementado/Testado localmente/Testado com banco real**.
- **Headers HTTP**: `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`, `poweredByHeader=false`. **Implementado/Testado localmente**.

## Limitações / Riscos
- Senha compartilhada sem identidade individual/MFA/revogação granular. **Pendente por escopo**.
- Upstash distribuído implementado, mas **não validado contra serviço real** (sem conta/provisionamento nesta fase). **Dependente de validação externa**.
- `peek` + verificação de senha + `check` no erro não são atômicos entre instâncias; aceitável para baixo volume, mas não elimina corrida teórica. **Limitação conhecida**.
- IP `unknown` compartilha bucket; pode causar bloqueio colateral em ambiente sem headers confiáveis. **Limitação conhecida**.
- Rate limit não aplicado a exports/downloads/APIs autenticadas. **Pendente**.
- Vercel Blob `access:"public"` risco de URL direta. **Pendente mitigação**.
- 4 moderate dev deps em cadeia `drizzle-kit/@esbuild-kit/esbuild`. **Pendente**.
- FK Turso/libsql HTTP não comprovada externamente. **Dependente de validação externa**.
