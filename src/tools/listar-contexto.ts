// Tool MCP "listar_contexto".
// Lista as entradas de contexto do projeto (mais recente primeiro).

import { z } from "zod";
import { PROJECT_ID } from "../config.js";
import { listContext } from "../storage/index.js";
import { formatEntries } from "../format.js";

const inputSchema = {
  limit: z
    .number()
    .int()
    .positive()
    .max(200)
    .optional()
    .describe("Maximo de entradas a listar (padrao 50)."),
};

type Args = z.infer<z.ZodObject<typeof inputSchema>>;

export const listarContexto = {
  name: "listar_contexto",
  title: "Listar contexto",
  description:
    "Lista o contexto salvo do projeto, do mais recente pro mais antigo.",
  inputSchema,
  handler: async (args: Args) => {
    const entries = await listContext({ projectId: PROJECT_ID, ...args });
    return {
      content: [{ type: "text" as const, text: formatEntries(entries) }],
    };
  },
};
