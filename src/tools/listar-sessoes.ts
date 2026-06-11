// Tool MCP "listar_sessoes".
// Lista cronológica das sessões do projeto (mais recente primeiro).

import { z } from "zod";
import { PROJECT_ID } from "../config.js";
import { listSessions } from "../storage/index.js";
import { formatSessionIndex } from "../format.js";

const inputSchema = {
  limit: z.number().int().positive().max(100).default(20).describe("Máx. de sessões."),
  status: z.enum(["open", "paused", "done"]).optional().describe("Filtra por estado."),
};

type Args = z.infer<z.ZodObject<typeof inputSchema>>;

export const listarSessoes = {
  name: "listar_sessoes",
  title: "Listar sessões",
  description: "Lista as sessões salvas do projeto, da mais recente pra mais antiga.",
  inputSchema,
  handler: async (args: Args) => {
    const sessions = await listSessions({ projectId: PROJECT_ID, ...args });
    return {
      content: [{ type: "text" as const, text: formatSessionIndex(sessions) }],
    };
  },
};
