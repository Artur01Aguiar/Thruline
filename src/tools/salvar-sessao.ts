// Tool MCP "salvar_sessao".
// Persiste o estado retomável de uma sessão de trabalho como um resumo
// COMPRIMIDO e acionável (não o transcript). Chame ao concluir/pausar a tarefa.

import { z } from "zod";
import { PROJECT_ID, SOURCE } from "../config.js";
import { saveSession } from "../storage/index.js";
import { embed, EMBED_MODEL } from "../embed.js";

const inputSchema = {
  title: z.string().min(1).describe("Título curto da sessão (vira parte do id)."),
  summary: z
    .string()
    .min(1)
    .describe("Resumo comprimido do que rolou na sessão (não o transcript)."),
  nextSteps: z
    .array(z.string())
    .default([])
    .describe("Próximos passos inequívocos — o principal sinal pra retomar."),
  decisions: z.array(z.string()).default([]).describe("Decisões tomadas."),
  filesChanged: z.array(z.string()).default([]).describe("Arquivos alterados."),
  gotchas: z.array(z.string()).default([]).describe("Armadilhas/avisos."),
  tags: z.array(z.string()).default([]).describe("Rótulos livres pra filtro."),
  contextIds: z
    .array(z.string())
    .default([])
    .describe("IDs de memórias (salvar_contexto) capturadas nesta sessão."),
  status: z
    .enum(["open", "paused", "done"])
    .default("open")
    .describe("Estado da sessão."),
};

type Args = z.infer<z.ZodObject<typeof inputSchema>>;

export const salvarSessao = {
  name: "salvar_sessao",
  title: "Salvar sessão",
  description:
    "Salva o estado retomável de uma sessão de trabalho (resumo + próximos passos + decisões) no cofre. Depois é só 'retomar_sessao' em qualquer superfície pra continuar de onde parou.",
  inputSchema,
  handler: async (args: Args) => {
    // gera o embedding (passage) pra busca semântica; null degrada pra keyword
    const vec = await embed(`${args.title}. ${args.summary}`, "passage");
    const s = await saveSession({
      projectId: PROJECT_ID,
      source: SOURCE,
      ...args,
      embedding: vec ?? undefined,
      embeddingModel: vec ? EMBED_MODEL : undefined,
    });
    return {
      content: [
        {
          type: "text" as const,
          text:
            `Sessão salva: ${s.title} (#${s.id}).\n` +
            `Pra retomar depois: retomar_sessao { sessionId: "${s.id}" } ` +
            `ou retomar_sessao { query: "${s.title}" }.`,
        },
      ],
    };
  },
};
