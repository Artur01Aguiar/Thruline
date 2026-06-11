# Instalar o cofre-do-claude no seu Claude Code

O cofre é a **memória compartilhada** do projeto. Ele vive na nuvem (Supabase),
então o que você salva numa máquina/superfície aparece em todas as outras — é a
**continuidade cross-surface**.

## 1. Clonar e preparar

```bash
git clone <repo> cofre-do-claude
cd cofre-do-claude
npm install        # o script "prepare" já compila pra dist/
```

## 2. Configurar o cofre (.env)

```bash
cp .env.example .env
```

Preencha o `.env` (lido pelo servidor MCP **e** pelos hooks):

```env
COFRE_STORAGE=supabase
SUPABASE_URL=https://SEU-PROJETO.supabase.co
SUPABASE_KEY=sb_publishable_...   # publishable (cliente). NUNCA a service-role.
PROJECT_ID=cofre-do-claude
COFRE_SOURCE=code
```

> Para usar **o seu próprio** cofre (recomendado pra quem não é o dono deste),
> crie um projeto Supabase, rode `supabase/schema.sql` e use a SUA URL+chave.
> O `.env` é gitignored — segredos não vão pro git.

## 3. Conectar no Claude Code

O `.mcp.json` na raiz já registra o servidor. Abra o Claude Code **nesta pasta**
e aceite o servidor MCP `cofre-do-claude` quando ele perguntar (ou rode
`claude mcp list` pra confirmar que está ativo).

## 4. Usar

Dentro do Claude Code, agora você tem as tools:

- **`salvar_sessao`** — ao concluir/pausar um trabalho: salva resumo + próximos passos.
- **`retomar_sessao`** — "continua aquela pesquisa X" → recupera o contexto.
- **`buscar_sessoes` / `listar_sessoes`** — achar o que existe.
- `salvar_contexto` / `buscar_contexto` / `listar_contexto` / `importar_contexto` — memórias atômicas.

Os **hooks** (em `.claude/settings.json`) injetam as sessões abertas no início e
gravam um rascunho no fim — captura automática.

## 5. Ver no painel

```bash
cd ui && npm install && npx next dev -p 3007
```

Abra http://localhost:3007 — o painel lê o **mesmo cofre na nuvem**.
(Para o painel ler a nuvem, exporte `SUPABASE_URL`/`SUPABASE_KEY`/`COFRE_STORAGE=supabase` no ambiente onde roda o `next dev`.)

## Outras superfícies (Cowork / Chat)

Cowork e Chat conectam via **custom connector (URL HTTPS)** — exige o endpoint
remoto do cofre publicado e plano pago. Esse é o próximo passo (deploy do
`/api/mcp` na Vercel). Enquanto isso, use o botão **"Copiar pacote de retomada"**
no painel pra levar o contexto de uma superfície pra outra manualmente.
