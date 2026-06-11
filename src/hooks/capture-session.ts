// Hook SessionEnd: captura de QUALIDADE da sessão no cofre quando ela fecha.
//
// Um hook 'command' não chama LLM sozinho — então delegamos o resumo ao
// src/summarize.ts (CLI grátis via sua assinatura → SDK como fallback) e
// gravamos um estado retomável de verdade (summary + nextSteps inequívocos +
// decisions + gotchas + filesChanged + status).
//
// Fluxo: lê o transcript (transcript_path via stdin) → monta um transcript
// role-tagged (fala do user + texto do Claude + ações de tool com arquivos) →
// tenta resumo de qualidade. Indisponível (sem claude/sem key) → cai no rascunho
// heurístico (status "paused", tag "rascunho"). Embeda o resultado pra entrar
// no cérebro semântico. SessionEnd ignora exit/stdout, então falhar é silencioso.
// Build: `npm run build`.

import { readFile } from "node:fs/promises";
import { saveSession } from "../storage/index.js";
import { PROJECT_ID as PROJECT, SOURCE, IN_CAPTURE } from "../config.js";
import { summarizeTranscript } from "../summarize.js";
import { embed, EMBED_MODEL } from "../embed.js";
import type { SessionInput } from "../types.js";

// ~60k chars ≈ 15k tokens: barato no Haiku e cobre a maioria das sessões.
const MAX_CHARS = 60_000;

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of process.stdin) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

/** Texto puro de um content (string ou array de blocos), só blocos `text`. */
function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((c) => {
      if (c && typeof c === "object") {
        const b = c as { type?: string; text?: unknown };
        if (b.type === "text" && typeof b.text === "string") return b.text;
      }
      return "";
    })
    .filter(Boolean)
    .join(" ");
}

/** Texto + marcadores de ferramenta (nome + arquivo) de um turno do assistente. */
function assistantOf(content: unknown): { text: string; tools: string[] } {
  const texts: string[] = [];
  const tools: string[] = [];
  if (Array.isArray(content)) {
    for (const c of content) {
      if (!c || typeof c !== "object") continue;
      const b = c as { type?: string; text?: unknown; name?: unknown; input?: Record<string, unknown> };
      if (b.type === "text" && typeof b.text === "string") {
        texts.push(b.text);
      } else if (b.type === "tool_use" && typeof b.name === "string") {
        const inp = b.input ?? {};
        const path = inp.file_path ?? inp.path ?? inp.notebook_path;
        tools.push(typeof path === "string" ? `${b.name}: ${path}` : b.name);
      }
    }
  } else if (typeof content === "string") {
    texts.push(content);
  }
  return { text: texts.join(" "), tools };
}

/** Mantém início (objetivo) + fim (estado atual) quando o transcript é grande. */
function clip(s: string): string {
  if (s.length <= MAX_CHARS) return s;
  const head = s.slice(0, Math.floor(MAX_CHARS * 0.3));
  const tail = s.slice(-Math.floor(MAX_CHARS * 0.7));
  return `${head}\n\n…[trecho do meio omitido]…\n\n${tail}`;
}

/** Parseia o JSONL do transcript em texto role-tagged + as falas do usuário. */
function parseTranscript(raw: string): { transcript: string; userMsgs: string[] } {
  const lines: string[] = [];
  const userMsgs: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let obj: Record<string, unknown>;
    try {
      obj = JSON.parse(line);
    } catch {
      continue; // schema por-linha não documentado; tolera variações
    }
    if (obj.isMeta === true) continue;
    // toolUseResult cru não é fala — o conteúdo útil já vem nos blocos text/tool_use
    if (obj.toolUseResult !== undefined && obj.message === undefined) continue;
    const msg = (obj.message ?? obj) as Record<string, unknown>;

    if (msg.role === "user") {
      const text = textOf(msg.content).replace(/\s+/g, " ").trim();
      // ignora system-reminders e comandos embrulhados em tags (<...>)
      if (text && !text.startsWith("<") && text.length > 2) {
        lines.push(`USER: ${text}`);
        userMsgs.push(text);
      }
    } else if (msg.role === "assistant") {
      const { text, tools } = assistantOf(msg.content);
      const t = text.replace(/\s+/g, " ").trim();
      if (t) lines.push(`CLAUDE: ${t}`);
      for (const m of tools) lines.push(`CLAUDE [${m}]`);
    }
  }
  return { transcript: clip(lines.join("\n")), userMsgs };
}

async function main(): Promise<void> {
  // estamos DENTRO da captura headless (claude -p) → não recursar
  if (IN_CAPTURE) return;
  try {
    const evt = JSON.parse((await readStdin()) || "{}") as { transcript_path?: string };
    if (!evt.transcript_path) return;

    let raw = "";
    try {
      raw = await readFile(evt.transcript_path, "utf8");
    } catch {
      return;
    }

    const { transcript, userMsgs } = parseTranscript(raw);
    if (userMsgs.length < 1) return; // sessão vazia/trivial — não polui o cofre

    // 1) resumo de QUALIDADE via Haiku (structured output)
    const draft = await summarizeTranscript(transcript);

    let input: SessionInput;
    if (draft) {
      input = {
        projectId: PROJECT,
        source: SOURCE,
        title: draft.title,
        summary: draft.summary,
        nextSteps: draft.nextSteps,
        decisions: draft.decisions,
        gotchas: draft.gotchas,
        filesChanged: draft.filesChanged,
        status: draft.status,
        tags: ["auto"],
      };
    } else {
      // 2) fallback heurístico (sem API key / sem rede): rascunho pra refinar
      const title = userMsgs[0].slice(0, 60);
      input = {
        projectId: PROJECT,
        source: SOURCE,
        title: `rascunho: ${title}`,
        summary:
          `Rascunho automático (sem resumo de IA — defina ANTHROPIC_API_KEY no .env pra captura de qualidade). ` +
          `${userMsgs.length} mensagem(ns) do usuário. Começou com: "${userMsgs[0].slice(0, 180)}". ` +
          `→ Refine com salvar_sessao (resumo + próximos passos inequívocos).`,
        status: "paused",
        tags: ["rascunho", "auto"],
        nextSteps: [],
      };
    }

    // embedding pra busca semântica + auto-conexões (tolera embedder indisponível)
    const vec = await embed(`${input.title}. ${input.summary}`, "passage");
    if (vec) {
      input.embedding = vec;
      input.embeddingModel = EMBED_MODEL;
    }

    await saveSession(input);
  } catch {
    // SessionEnd ignora exit/stdout pro fluxo; falhar em silêncio é seguro
  }
}

main();
