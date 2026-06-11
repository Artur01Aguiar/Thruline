// Tool MCP "retomar_sessao".
// A retomada por intenção: carrega o contexto completo de UMA sessão, pronto
// pra injetar e continuar de onde parou. Aceita id exato OU query (top-1).

import { z } from "zod";
import { PROJECT_ID } from "../config.js";
import { getSession, listSessions, getEntry, getAllEntries } from "../storage/index.js";
import { rankSessions, topSimilar } from "../search.js";
import { formatSessionFull } from "../format.js";
import type { ContextEntry } from "../types.js";

const inputSchema = {
  sessionId: z.string().optional().describe("ID exato da sessão (ex.: 2026-05-30-cofre-fatia-1)."),
  query: z
    .string()
    .optional()
    .describe("Linguagem natural: 'continua aquela ideia X'. Pega a sessão mais relevante."),
};

type Args = z.infer<z.ZodObject<typeof inputSchema>>;

export const retomarSessao = {
  name: "retomar_sessao",
  title: "Retomar sessão",
  description:
    "Carrega o contexto completo de uma sessão (resumo, decisões, próximos passos, memórias vinculadas) pra continuar de onde parou. Informe sessionId OU query em linguagem natural.",
  inputSchema,
  handler: async (args: Args) => {
    let session = args.sessionId ? await getSession(args.sessionId) : undefined;

    if (!session && args.query) {
      const all = await listSessions({ projectId: PROJECT_ID, limit: 200 });
      const ranked = await rankSessions(args.query, all, 1);
      session = ranked[0];
    }

    if (!session) {
      return {
        content: [
          {
            type: "text" as const,
            text: "Nenhuma sessão encontrada. Tente buscar_sessoes pra ver o que existe.",
          },
        ],
      };
    }

    const linked = (
      await Promise.all(session.contextIds.map((id) => getEntry(id)))
    ).filter((e): e is ContextEntry => Boolean(e));

    let texto = formatSessionFull(session, linked);

    // cérebro auto-conectado: memórias RELACIONADAS por semântica (não vinculadas à mão)
    if (session.embedding && session.embedding.length) {
      const linkedIds = new Set(session.contextIds);
      const pool = (await getAllEntries(PROJECT_ID)).filter((e) => !linkedIds.has(e.id));
      const near = topSimilar(session.embedding, pool, 4, 0.85);
      if (near.length) {
        texto +=
          "\n\n## Relacionadas (sugestão semântica)\n" +
          near.map((n) => `  ~ [${n.item.kind}] ${n.item.title ?? n.item.value}`).join("\n");
      }
    }

    return { content: [{ type: "text" as const, text: texto }] };
  },
};
