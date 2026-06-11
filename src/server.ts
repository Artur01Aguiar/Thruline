// Montagem do servidor MCP: cria o McpServer e registra as tools do cofre.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SERVER_INSTRUCTIONS } from "./config.js";
import { salvarContexto } from "./tools/salvar-contexto.js";
import { buscarContexto } from "./tools/buscar-contexto.js";
import { listarContexto } from "./tools/listar-contexto.js";
import { importarContexto } from "./tools/importar-contexto.js";
import { salvarSessao } from "./tools/salvar-sessao.js";
import { buscarSessoes } from "./tools/buscar-sessoes.js";
import { retomarSessao } from "./tools/retomar-sessao.js";
import { listarSessoes } from "./tools/listar-sessoes.js";
import { auditarCofre } from "./tools/auditar-cofre.js";

export function createServer(): McpServer {
  const server = new McpServer(
    { name: "cofre-do-claude", version: "0.2.0" },
    { instructions: SERVER_INSTRUCTIONS },
  );

  const reg = (t: {
    name: string;
    title: string;
    description: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    inputSchema: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    handler: any;
  }) =>
    server.registerTool(
      t.name,
      { title: t.title, description: t.description, inputSchema: t.inputSchema },
      t.handler,
    );

  // memórias atômicas
  reg(salvarContexto);
  reg(buscarContexto);
  reg(listarContexto);
  reg(importarContexto);

  // sessões retomáveis (o coração do produto)
  reg(salvarSessao);
  reg(buscarSessoes);
  reg(retomarSessao);
  reg(listarSessoes);

  // o Guardião — inteligência cross-surface (tensões, fios soltos, conexões)
  reg(auditarCofre);

  return server;
}
