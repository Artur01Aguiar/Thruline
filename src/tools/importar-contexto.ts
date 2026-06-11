// Tool MCP "importar_contexto".
// Importa VÁRIAS memórias de uma vez (capture = "import"). Use quando o Claude
// lê um CLAUDE.md, um transcript de chat ou notas e quer trazer tudo pro cofre.

import { z } from "zod";
import { PROJECT_ID } from "../config.js";
import { saveMany } from "../storage/index.js";
import { embed, EMBED_MODEL } from "../embed.js";

const item = z.object({
  value: z.string().min(1).describe("Conteúdo da memória."),
  title: z.string().optional().describe("Título curto e legível."),
  kind: z
    .enum(["decision", "finding", "task", "fact", "preference", "note"])
    .default("note")
    .describe("Tipo da memória."),
  key: z.string().optional().describe("Rótulo curto opcional."),
});

const inputSchema = {
  items: z.array(item).min(1).describe("Lista de memórias a importar."),
  source: z
    .enum(["code", "cowork", "chat"])
    .optional()
    .describe("Superfície de origem das memórias importadas."),
  session: z
    .string()
    .optional()
    .describe("Rótulo da origem (ex.: 'import · CLAUDE.md')."),
};

type Args = z.infer<z.ZodObject<typeof inputSchema>>;

export const importarContexto = {
  name: "importar_contexto",
  title: "Importar contexto",
  description:
    "Importa várias memórias de uma vez pro cofre (de um CLAUDE.md, transcript de chat, notas). Marca como capture='import'. Cada item vira uma memória.",
  inputSchema,
  handler: async (args: Args) => {
    const inputs = await Promise.all(
      args.items.map(async (it) => {
        const vec = await embed(`${it.title ?? ""}. ${it.value}`, "passage");
        return {
          projectId: PROJECT_ID,
          capture: "import" as const,
          source: args.source,
          session: args.session ?? "import",
          kind: it.kind,
          title: it.title,
          value: it.value,
          key: it.key,
          embedding: vec ?? undefined,
          embeddingModel: vec ? EMBED_MODEL : undefined,
        };
      }),
    );
    const created = await saveMany(inputs);
    return {
      content: [
        {
          type: "text" as const,
          text: `Importadas ${created.length} memória(s) pro cofre.`,
        },
      ],
    };
  },
};
