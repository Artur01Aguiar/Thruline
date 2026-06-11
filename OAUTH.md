# OAuth + multi-usuário (cada um com seu cofre)

Pesquisado e desenhado. O caminho mais simples e correto: **não escrever um
authorization server à mão** — usar o **Supabase OAuth 2.1 Server** (nativo, beta,
grátis) como Authorization Server, e a nossa Edge Function (`cofre-mcp`) como
**Resource Server**. O Claude faz todo o fluxo OAuth sozinho (Auth Code + PKCE + DCR).

## Divisão honesta de trabalho

**Você (≈2 min, no dashboard — eu não consigo via MCP):**
1. Supabase → projeto `cofre-do-claude` → **Authentication → OAuth Server**.
2. **Habilitar** o OAuth 2.1 Server e ligar **Allow dynamic client registration** (DCR).
   - Isso faz o Claude se registrar sozinho (sem você colar Client ID/Secret).
3. Me avisar. (Opcional: confirmar que existe um usuário em `auth.users` pra ser dono.)

**Eu (assim que você ligar — implemento, deployo e testo por curl):**
1. Na Edge Function, servir o **Protected Resource Metadata (PRM)**:
   `{ resource, authorization_servers: ["https://YOUR-PROJECT.supabase.co/auth/v1"], scopes_supported: ["openid","email","profile"], bearer_methods_supported: ["header"] }`
2. Responder **401 + `WWW-Authenticate: Bearer resource_metadata="…"`** quando faltar token (atrás de uma flag `COFRE_AUTH_REQUIRED`, pra não quebrar o que já funciona enquanto migramos).
3. **Validar o JWT** de cada request: assinatura via JWKS do Supabase + `iss` + `exp` + **`aud`** (rejeitar token de outro recurso). Lib `jose` roda nativo no Deno.
4. Extrair o `sub` (user_id) do token → vira o **`owner_id`** (multi-tenant).
5. **Multi-tenant junto** (senão "RLS é teatro"): `owner_id` em `contexts`/`sessions`, políticas RLS `auth.uid() = owner_id`, e a Edge Function passa a usar a identidade do token (não mais service-role pros dados do usuário).
6. Construir a **tela de consent** (única UI obrigatória do OAuth; o Supabase não gera): rota `/oauth/consent` no app Next usando `supabase.auth.oauth.getAuthorizationDetails/approveAuthorization`.

**Só você valida (no teu claude.ai):** adicionar o custom connector (cola só a URL),
passar pelo consent no browser, e confirmar o end-to-end. Há quirks conhecidos de DCR
no client do Claude (issues #26675, #112) que só aparecem aí.

## Limites honestos
- Supabase OAuth Server está em **beta** (ok pra demo/reputação; não pra algo crítico sem plano B).
- **Scopes fixos** (openid/email/profile/phone) — sem permissão granular por tool ainda.
- O **stdio local** (Code na sua máquina) é single-user por natureza; multi-tenant real só faz sentido no caminho **remoto autenticado** (o `sub` do JWT vira o dono).
- Conectores remotos (Cowork/Chat) exigem **plano pago** Claude.

## Sequência
Você liga o OAuth server → eu confirmo o AS metadata por curl → sirvo PRM + 401 +
valido JWT + RLS por dono + deploy → testo o fluxo todo com o MCP Inspector como
stand-in do Claude → construo a tela de consent → **você valida o connector no claude.ai**.

Fontes: spec MCP Authorization, docs Supabase OAuth Server / MCP Authentication, RFC 9728/7591/8707.
