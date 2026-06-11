// Tool MCP "buscar_contexto".
// Busca contexto relevante do projeto por texto e/ou tipo. Use no inicio de
// uma tarefa pra recuperar decisoes e descobertas anteriores.

import { z } from "zod";
import { PROJECT_ID } from "../config.js";
import { searchContext } from "../storage/index.js";
import { formatEntries } from "../format.js";

const inputSchema = {
  query: z
    .string()
    .optional()
    .describe("Texto pra buscar no conteudo e nos rotulos das entradas."),
  kind: z
    .enum(["decision", "finding", "task", "fact", "preference", "note"])
    .optional()
    .describe("Filtra por tipo de contexto."),
  limit: z
    .number()
    .int()
    .positive()
    .max(100)
    .optional()
    .describe("Maximo de resultados (padrao 20)."),
};

type Args = z.infer<z.ZodObject<typeof inputSchema>>;

export const buscarContexto = {
  name: "buscar_contexto",
  title: "Buscar contexto",
  description:
    "Busca contexto salvo do projeto por texto e/ou tipo. Use no inicio de uma tarefa pra recuperar decisoes e descobertas de outras superficies.",
  inputSchema,
  handler: async (args: Args) => {
    const entries = await searchContext({ projectId: PROJECT_ID, ...args });
    return {
      content: [{ type: "text" as const, text: formatEntries(entries) }],
    };
  },
};
