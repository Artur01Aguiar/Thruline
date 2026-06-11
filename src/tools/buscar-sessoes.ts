// Tool MCP "buscar_sessoes".
// Índice enxuto de sessões pra escolher o que retomar (index-first).
// Fase 1: busca por keyword. Fase 3: híbrido keyword + semântico (RRF).

import { z } from "zod";
import { PROJECT_ID } from "../config.js";
import { listSessions } from "../storage/index.js";
import { rankSessions } from "../search.js";
import { formatSessionIndex } from "../format.js";

const inputSchema = {
  query: z
    .string()
    .optional()
    .describe("Texto/intenção pra buscar (ex.: 'aquela ideia de memória compartilhada')."),
  status: z.enum(["open", "paused", "done"]).optional().describe("Filtra por estado."),
  tag: z.string().optional().describe("Filtra por tag."),
  limit: z.number().int().positive().max(50).default(5).describe("Máx. de resultados."),
};

type Args = z.infer<z.ZodObject<typeof inputSchema>>;

export const buscarSessoes = {
  name: "buscar_sessoes",
  title: "Buscar sessões",
  description:
    "Lista sessões candidatas pra retomar, por texto/estado/tag (índice curto). Use pra achar 'aquela sessão sobre X' antes de retomar.",
  inputSchema,
  handler: async (args: Args) => {
    let sessions = await listSessions({
      projectId: PROJECT_ID,
      status: args.status,
      limit: 200,
    });
    if (args.tag) sessions = sessions.filter((s) => s.tags.includes(args.tag!));
    const ranked = args.query
      ? await rankSessions(args.query, sessions, args.limit ?? 5)
      : sessions.slice(0, args.limit ?? 5);
    return {
      content: [{ type: "text" as const, text: formatSessionIndex(ranked) }],
    };
  },
};
