// Ponte genérica pro Claude: roda um prompt one-shot e devolve JSON.
// Grátis pela assinatura (claude -p headless, não-bare) → SDK como fallback
// (só com ANTHROPIC_API_KEY). null = indisponível → o chamador usa heurística.
// Isolado de MCP/hooks (--strict-mcp-config vazio + sentinela COFRE_CAPTURE_LOCK).

import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import Anthropic from "@anthropic-ai/sdk";

export interface AskOptions {
  /** omitir = usa o modelo default do Claude Code do usuário (melhor raciocínio, grátis) */
  model?: string;
  timeoutMs?: number;
}

/** Extrai o primeiro objeto JSON de um texto (tolera fences/prosa em volta). */
export function extractJSON<T = unknown>(text: string): T | null {
  if (!text) return null;
  let s = text.trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(s.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

async function emptyMcpFile(): Promise<string> {
  const p = join(tmpdir(), "cofre-mcp-empty.json");
  try {
    await writeFile(p, '{"mcpServers":{}}', "utf8");
  } catch {
    /* sem isolamento de MCP ainda funciona */
  }
  return p;
}

async function viaCli<T>(instruction: string, input: string, opts: AskOptions): Promise<T | null> {
  const isWin = process.platform === "win32";
  const mcp = await emptyMcpFile();
  const env = { ...process.env, COFRE_CAPTURE_LOCK: "1" };
  const cwd = process.cwd();
  const modelArgs = opts.model ? ["--model", opts.model] : [];
  const winModel = opts.model ? `--model ${opts.model} ` : "";
  const rawArgs = ["-p", instruction, ...modelArgs, "--output-format", "json", "--strict-mcp-config", "--mcp-config", mcp];

  return new Promise<T | null>((resolve) => {
    let done = false;
    const finish = (v: T | null) => {
      if (!done) {
        done = true;
        resolve(v);
      }
    };

    let child: ReturnType<typeof spawn>;
    try {
      // Windows: linha única (claude é .cmd, evita o aviso DEP0190). Unix: args array.
      child = isWin
        ? spawn(
            `claude -p "${instruction}" ${winModel}--output-format json --strict-mcp-config --mcp-config "${mcp}"`,
            { cwd, env, shell: true, stdio: ["pipe", "pipe", "ignore"] },
          )
        : spawn("claude", rawArgs, { cwd, env, stdio: ["pipe", "pipe", process.env.COFRE_DEBUG ? "pipe" : "ignore"] });
    } catch (e) {
      if (process.env.COFRE_DEBUG) console.error("[cli] spawn falhou:", e);
      finish(null);
      return;
    }
    let err = "";
    if (process.env.COFRE_DEBUG) child.stderr?.on("data", (d) => (err += d.toString()));

    const timer = setTimeout(() => {
      try {
        child.kill();
      } catch {
        /* noop */
      }
      finish(null);
    }, opts.timeoutMs ?? 120_000);

    let out = "";
    child.on("error", () => {
      clearTimeout(timer);
      finish(null);
    });
    child.stdout?.on("data", (d) => (out += d.toString()));
    child.on("close", (code) => {
      clearTimeout(timer);
      if (process.env.COFRE_DEBUG) {
        console.error(`[cli] exit=${code} out.len=${out.length} err=${err.slice(0, 400)}`);
        if (out) console.error(`[cli] out head: ${out.slice(0, 300)}`);
      }
      if (code !== 0 || !out.trim()) {
        finish(null);
        return;
      }
      try {
        const envelope = JSON.parse(out) as { result?: unknown };
        const parsed = extractJSON<T>(typeof envelope.result === "string" ? envelope.result : "");
        if (process.env.COFRE_DEBUG && !parsed) console.error(`[cli] extractJSON falhou. result=${String(envelope.result).slice(0, 300)}`);
        finish(parsed);
      } catch (e) {
        if (process.env.COFRE_DEBUG) console.error("[cli] JSON.parse(out) falhou:", e);
        finish(null);
      }
    });

    try {
      child.stdin?.write(input);
      child.stdin?.end();
    } catch {
      clearTimeout(timer);
      finish(null);
    }
  });
}

async function viaSdk<T>(instruction: string, input: string, opts: AskOptions): Promise<T | null> {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  try {
    const client = new Anthropic();
    const res = await client.messages.create({
      model: opts.model ?? "claude-haiku-4-5",
      max_tokens: 2048,
      system: [{ type: "text", text: instruction, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: input }],
    });
    const t = res.content.find((b) => b.type === "text");
    return t && t.type === "text" ? extractJSON<T>(t.text) : null;
  } catch {
    return null;
  }
}

/**
 * Roda `instruction` (vai no -p, deve pedir saída só-JSON) com `input` (vai no
 * stdin). Tenta o CLI grátis, depois o SDK. `null` = nenhum disponível.
 */
export async function askClaudeJSON<T = unknown>(
  instruction: string,
  input: string,
  opts: AskOptions = {},
): Promise<T | null> {
  if (!input.trim()) return null;
  return (await viaCli<T>(instruction, input, opts)) ?? (await viaSdk<T>(instruction, input, opts));
}
