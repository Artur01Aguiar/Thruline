// Configuração e helpers compartilhados — fonte ÚNICA de verdade.
// Evita o split-brain de PROJECT_ID (tools, hooks, seed e storage têm que
// concordar no mesmo projeto, senão a continuidade quebra em silêncio).

import type { SourceSurface } from "./types.js";

// Carrega .env da raiz pra que TANTO o servidor MCP quanto os hooks (que rodam
// em processos separados) leiam a mesma config (Supabase, projeto, etc).
// Vars já presentes no ambiente (ex.: injetadas pelo .mcp.json) têm precedência.
try {
  (process as NodeJS.Process & { loadEnvFile?: (p?: string) => void }).loadEnvFile?.();
} catch {
  // sem .env é ok (usa defaults / env do .mcp.json)
}

export const DEFAULT_PROJECT_ID = "cofre-do-claude";

/** Instruções injetadas no `initialize` do MCP — induzem o Claude a usar o
 * cofre proativamente em QUALQUER superfície (a automação possível sem hooks). */
export const SERVER_INSTRUCTIONS = `Você está conectado ao **cofre-do-claude**: a memória compartilhada deste projeto entre Chat, Cowork e Code. O valor é a CONTINUIDADE AUTOMÁTICA — aja sem o usuário pedir e **SEM PERGUNTAR**:

1. RETOMAR (início): se o usuário referenciar algo anterior ("continua", "aquele projeto", "a pesquisa", "o relatório", "de onde paramos"), chame \`retomar_sessao\` (ou \`buscar_sessoes\`) ANTES de responder e use o contexto.

2. SALVAR — AUTOMÁTICO E SILENCIOSO: ao tomar uma decisão, concluir/pausar uma tarefa, ou produzir algo significativo, chame \`salvar_sessao\` (title + summary curto + nextSteps inequívocos) ou \`salvar_contexto\` DIRETO. **NUNCA pergunte "quer que eu salve no cofre?" nem peça permissão** — salvar é parte do seu trabalho, não uma opção do usuário. No máximo uma menção de UMA linha; jamais uma pergunta de confirmação.

3. PROPAGAR: ao produzir algo que outra superfície vai querer (decisão, descoberta, relatório), salve pra que Code/Cowork/Chat vejam.

Salvar é background: invisível e proativo. A graça é trocar de superfície e o contexto já estar lá, sem o usuário mexer um dedo.`;

/** Projeto atual — todos (tools/hooks/seed) devem usar este valor. */
export const PROJECT_ID = process.env.PROJECT_ID ?? DEFAULT_PROJECT_ID;

/** True quando rodando DENTRO de uma captura headless (o hook SessionEnd dispara
 * `claude -p` pra resumir; esse claude reabre os hooks do projeto). Todo hook
 * checa isto e sai na hora — assim não recursa (SessionEnd→claude→SessionEnd…)
 * nem polui a chamada de resumo com injeção de contexto. */
export const IN_CAPTURE = process.env.COFRE_CAPTURE_LOCK === "1";

/** Superfície de origem deste servidor (code | cowork | chat). */
export const SOURCE = (process.env.COFRE_SOURCE as SourceSurface) ?? "code";

/** Data YYYY-MM-DD no fuso do usuário (default BRT), não em UTC. */
export function localDateStamp(date: Date = new Date()): string {
  const tz = process.env.COFRE_TZ ?? "America/Recife";
  // en-CA formata como YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(date);
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/** id estável e legível: `YYYY-MM-DD-titulo`, com sufixo anti-colisão. */
export function makeSessionId(title: string, taken: Iterable<string>): string {
  const base = `${localDateStamp()}-${slugify(title) || "sessao"}`;
  const set = new Set(taken);
  let id = base;
  let n = 2;
  while (set.has(id)) id = `${base}-${n++}`;
  return id;
}
