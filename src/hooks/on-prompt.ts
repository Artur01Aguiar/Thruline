// Hook UserPromptSubmit: detecta quando você está RETOMANDO algo ("continua",
// "aquele projeto", "a pesquisa", "o relatório", "de onde paramos") e injeta
// automaticamente o contexto da sessão mais relevante — antes do Claude responder.
// Isso torna a retomada no Code 100% automática (nem precisa chamar a tool).
// Em UserPromptSubmit, o stdout vira contexto adicional. Build: `npm run build`.

import { PROJECT_ID, IN_CAPTURE } from "../config.js";
import { searchSessions } from "../storage/index.js";
import { formatSessionFull } from "../format.js";
import { getEntry } from "../storage/index.js";
import type { ContextEntry } from "../types.js";

const GATILHO =
  /\b(continu|retoma|retomar|aquele|aquela|aquilo|o projeto|a pesquisa|o relat|a sess|onde paramos|de onde|voltar pra|voltando)/i;

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of process.stdin) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

async function main(): Promise<void> {
  if (IN_CAPTURE) return; // dentro da captura headless: não retomar nada
  try {
    const evt = JSON.parse((await readStdin()) || "{}") as { prompt?: string };
    const prompt = evt.prompt ?? "";
    if (!prompt || !GATILHO.test(prompt)) return; // só age quando parece retomada

    const hits = await searchSessions({ projectId: PROJECT_ID, query: prompt, limit: 1 });
    const session = hits[0];
    if (!session) return;

    const linked = (
      await Promise.all(session.contextIds.map((id) => getEntry(id)))
    ).filter((e): e is ContextEntry => Boolean(e));

    process.stdout.write(
      `## Cofre — retomada automática (parece que você quer continuar algo)\n\n` +
        formatSessionFull(session, linked),
    );
  } catch {
    // silencioso
  }
}

main();
