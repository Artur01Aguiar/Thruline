// Resumo de QUALIDADE do fim de sessão — transforma o transcript cru num estado
// retomável (title, summary, nextSteps inequívocos, decisions, gotchas,
// filesChanged, status). Um hook 'command' não chama LLM sozinho, então o hook
// SessionEnd delega aqui.
//
// Dois backends, nesta ordem (o 1º é o padrão de graça):
//   1. CLI: dispara o `claude` que VOCÊ já tem logado (assinatura) em modo
//      headless (`claude -p`). Custo zero, sem API key. Não-bare pra usar o
//      login da assinatura; isolado de MCP/hooks via flag + sentinela de env.
//   2. SDK: Anthropic API (Haiku) — só se o CLI falhar E houver ANTHROPIC_API_KEY.
// Nenhum dos dois disponível → retorna null e o hook cai no rascunho heurístico.
// Nunca quebra o fechamento da sessão.

import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import Anthropic from "@anthropic-ai/sdk";
import type { SessionStatus } from "./types.js";

export interface SessionDraft {
  title: string;
  summary: string;
  nextSteps: string[];
  decisions: string[];
  gotchas: string[];
  filesChanged: string[];
  status: SessionStatus;
}

const STATUSES: readonly SessionStatus[] = ["open", "paused", "done"];

// Instrução em UMA linha e ASCII puro (sem " % ! nem quebras): sobrevive ao
// quoting do cmd.exe no Windows quando vira argumento do `claude -p`. O conteúdo
// dos campos sai em PT-BR porque a instrução pede.
const INSTRUCTION =
  "You are compressing a Claude Code session transcript (provided as input below) into a RESUMABLE summary for cofre-do-claude, the shared memory across Claude Chat, Cowork and Code; it will be read later, maybe on another surface, by someone who wants to CONTINUE where they left off. Respond with ONLY a single JSON object (no markdown, no code fences, no prose around it) with exactly these keys: title (3 to 8 words, concrete, the real topic of the work, in Brazilian Portuguese), summary (2 to 5 sentences in Brazilian Portuguese: WHAT was done and WHERE it stands now, compressed, not turn by turn), nextSteps (array of UNAMBIGUOUS next steps, each naming a specific file/command/target, empty array if nothing is pending), decisions (array of technical decisions made and the reason), gotchas (array of pitfalls or learnings that save time later), filesChanged (array of file paths actually created or edited), status (one of open, paused, done). Be specific and honest; do not invent progress, decisions or files not present in the transcript. Keep technical terms in English; write prose in Brazilian Portuguese.";

function cleanArr(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => String(x).trim()).filter(Boolean).slice(0, 12);
}

function normalize(d: Partial<SessionDraft>): SessionDraft | null {
  if (!d.title || !d.summary) return null;
  return {
    title: String(d.title).slice(0, 80),
    summary: String(d.summary),
    nextSteps: cleanArr(d.nextSteps),
    decisions: cleanArr(d.decisions),
    gotchas: cleanArr(d.gotchas),
    filesChanged: cleanArr(d.filesChanged),
    status: STATUSES.includes(d.status as SessionStatus) ? (d.status as SessionStatus) : "paused",
  };
}

/** Extrai o objeto JSON de um texto que deveria ser só JSON (tolera fences/prosa). */
function parseDraftFromText(text: string): SessionDraft | null {
  if (!text) return null;
  let s = text.trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return normalize(JSON.parse(s.slice(start, end + 1)) as Partial<SessionDraft>);
  } catch {
    return null;
  }
}

// ----- backend 1: CLI (grátis, usa a assinatura logada) -----
async function viaCli(transcript: string): Promise<SessionDraft | null> {
  const isWin = process.platform === "win32";

  // MCP vazio num arquivo → headless não conecta no MCP do projeto.
  // (arquivo evita o cmd.exe mastigar as chaves de um JSON inline no Windows)
  const mcpPath = join(tmpdir(), "cofre-mcp-empty.json");
  try {
    await writeFile(mcpPath, '{"mcpServers":{}}', "utf8");
  } catch {
    /* sem isolamento de MCP ainda funciona; segue */
  }

  const rawArgs = [
    "-p", INSTRUCTION,
    "--model", "haiku",
    "--output-format", "json",
    "--strict-mcp-config",
    "--mcp-config", mcpPath,
  ];
  // sentinela: o claude filho reabre os hooks do projeto; eles checam isto e
  // saem na hora (sem recursão, sem injeção de contexto na chamada de resumo).
  const env = { ...process.env, COFRE_CAPTURE_LOCK: "1" };
  const cwd = process.cwd();

  return new Promise<SessionDraft | null>((resolve) => {
    let done = false;
    const finish = (v: SessionDraft | null) => {
      if (!done) {
        done = true;
        resolve(v);
      }
    };

    let child: ReturnType<typeof spawn>;
    try {
      // Windows: claude é .cmd, precisa de shell. Pra não cair no aviso DEP0190
      // (args + shell:true), passo a linha inteira como string única e eu mesmo
      // quoto — nenhum arg tem aspas internas, então embrulhar é seguro.
      // Unix: args array sem shell (limpo, sem escaping).
      child = isWin
        ? spawn(
            `claude -p "${INSTRUCTION}" --model haiku --output-format json --strict-mcp-config --mcp-config "${mcpPath}"`,
            { cwd, env, shell: true, stdio: ["pipe", "pipe", "ignore"] },
          )
        : spawn("claude", rawArgs, { cwd, env, stdio: ["pipe", "pipe", "ignore"] });
    } catch {
      finish(null);
      return;
    }

    const timer = setTimeout(() => {
      try {
        child.kill();
      } catch {
        /* noop */
      }
      finish(null);
    }, 50_000);

    let out = "";
    // ex.: claude não instalado (ENOENT) → cai no fallback
    child.on("error", () => {
      clearTimeout(timer);
      finish(null);
    });
    child.stdout?.on("data", (d) => (out += d.toString()));
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0 || !out.trim()) {
        finish(null);
        return;
      }
      try {
        const envelope = JSON.parse(out) as { result?: unknown };
        finish(parseDraftFromText(typeof envelope.result === "string" ? envelope.result : ""));
      } catch {
        finish(null);
      }
    });

    try {
      child.stdin?.write(transcript);
      child.stdin?.end();
    } catch {
      clearTimeout(timer);
      finish(null);
    }
  });
}

// ----- backend 2: SDK (fallback opcional, custa centavos, precisa de API key) -----
const SDK_SYSTEM = `Você comprime uma sessão de trabalho de dev (transcript de uma conversa com o Claude Code) num resumo RETOMÁVEL para o cofre-do-claude — a memória compartilhada entre Claude Chat, Cowork e Code. Será lido depois, talvez em outra superfície, por quem quer CONTINUAR de onde parou. title: 3–8 palavras concretas (PT-BR). summary: 2–5 frases (PT-BR): o que foi feito e onde está agora; comprima. nextSteps: passos INEQUÍVOCOS (nomeie arquivo/comando/alvo); vazio se nada pendente. decisions/gotchas/filesChanged: só o real. status: done|paused|open. Seja honesto: não invente progresso. Sempre chame record_session.`;

const SDK_TOOL: Anthropic.Tool = {
  name: "record_session",
  description: "Grava o resumo estruturado e retomável da sessão no cofre.",
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      title: { type: "string" },
      summary: { type: "string" },
      nextSteps: { type: "array", items: { type: "string" } },
      decisions: { type: "array", items: { type: "string" } },
      gotchas: { type: "array", items: { type: "string" } },
      filesChanged: { type: "array", items: { type: "string" } },
      status: { type: "string", enum: ["open", "paused", "done"] },
    },
    required: ["title", "summary", "nextSteps", "decisions", "gotchas", "filesChanged", "status"],
    additionalProperties: false,
  },
};

async function viaSdk(transcript: string): Promise<SessionDraft | null> {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: "claude-haiku-4-5",
      max_tokens: 2048,
      system: [{ type: "text", text: SDK_SYSTEM, cache_control: { type: "ephemeral" } }],
      tools: [SDK_TOOL],
      tool_choice: { type: "tool", name: "record_session" },
      messages: [{ role: "user", content: `Transcript da sessão (role-tagged):\n\n${transcript}` }],
    });
    const block = res.content.find((b) => b.type === "tool_use");
    if (!block || block.type !== "tool_use") return null;
    return normalize(block.input as Partial<SessionDraft>);
  } catch {
    return null;
  }
}

/**
 * Comprime o transcript num rascunho de qualidade. Tenta o CLI grátis (assinatura),
 * depois o SDK (se houver API key). `null` = nenhum disponível → fallback heurístico.
 */
export async function summarizeTranscript(transcript: string): Promise<SessionDraft | null> {
  if (!transcript.trim()) return null;
  return (await viaCli(transcript)) ?? (await viaSdk(transcript));
}
