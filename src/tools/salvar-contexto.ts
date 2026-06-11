// Tool MCP "salvar_contexto".
// Salva uma decisao/descoberta/estado/nota/tarefa no cofre do projeto atual,
// opcionalmente referenciando outras entradas (continuidade cross-surface).

import { z } from "zod";
import { PROJECT_ID, SOURCE } from "../config.js";
import { saveContext, getAllEntries } from "../storage/index.js";
import { embed, EMBED_MODEL } from "../embed.js";
import { topSimilar } from "../search.js";

const inputSchema = {
  value: z
    .string()
    .min(1)
    .describe("O conteudo a salvar (a decisao, descoberta, estado ou tarefa)."),
  kind: z
    .enum(["decision", "finding", "task", "fact", "preference", "note"])
    .default("note")
    .describe(
      "Tipo: decisão, descoberta, tarefa, fato, preferência ou nota.",
    ),
  title: z
    .string()
    .optional()
    .describe("Titulo curto e legivel (aparece na UI)."),
  key: z
    .string()
    .optional()
    .describe("Rotulo curto opcional pra facilitar a busca depois."),
  session: z
    .string()
    .optional()
    .describe("Identificador da sessao de origem, pra retomar de onde parou."),
  refs: z
    .array(z.string())
    .optional()
    .describe("IDs de outras entradas que esta referencia (continuidade)."),
};

type Args = z.infer<z.ZodObject<typeof inputSchema>>;

export const salvarContexto = {
  name: "salvar_contexto",
  title: "Salvar contexto",
  description:
    "Salva um pedaco de contexto no cofre compartilhado do projeto (decisao, descoberta, estado, nota, tarefa), pra que outras superficies do Claude o recuperem. Pode referenciar outras entradas via 'refs'.",
  inputSchema,
  handler: async (args: Args) => {
    const vec = await embed(`${args.title ?? ""}. ${args.value}`, "passage");
    const entry = await saveContext({
      projectId: PROJECT_ID,
      source: SOURCE,
      capture: "manual",
      ...args,
      embedding: vec ?? undefined,
      embeddingModel: vec ? EMBED_MODEL : undefined,
    });

    // sugere memórias relacionadas (conexão semântica) — o cérebro se conecta
    let rel = "";
    if (vec) {
      const others = (await getAllEntries(PROJECT_ID)).filter((e) => e.id !== entry.id);
      const near = topSimilar(vec, others, 3, 0.86);
      if (near.length) {
        rel = "\n🔗 Relacionadas: " + near.map((n) => n.item.title ?? n.item.value.slice(0, 40)).join("; ");
      }
    }

    return {
      content: [
        {
          type: "text" as const,
          text: `Salvo no cofre (${entry.kind}, #${entry.id.slice(0, 8)}): ${entry.title ?? entry.value}${rel}`,
        },
      ],
    };
  },
};
