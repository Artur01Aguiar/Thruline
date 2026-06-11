// Entrypoint do servidor MCP do cofre.
// Fatia 1: roda via stdio (local) pra conectar no Claude Code / Cowork.
// O endpoint remoto (HTTPS via streamableHttp) vem depois.
//
// IMPORTANTE: em stdio, o stdout e o canal do protocolo MCP. Todo log deve
// ir pro stderr (console.error) — usar console.log corromperia a conexao.

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server.js";
import { PROJECT_ID } from "./config.js";

function checkEnv(): void {
  // Em modo local (default) não exige nada. Só o driver supabase precisa de env.
  if ((process.env.COFRE_STORAGE ?? "local") !== "supabase") return;

  const faltando = ["SUPABASE_URL", "SUPABASE_KEY"].filter(
    (k) => !process.env[k],
  );
  if (faltando.length > 0) {
    console.error(
      `[cofre] COFRE_STORAGE=supabase mas faltam: ${faltando.join(", ")}.\n` +
        `Copie .env.example pra .env e preencha, ou use o driver local (padrão).`,
    );
    process.exit(1);
  }
}

async function main(): Promise<void> {
  checkEnv();

  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error(`[cofre] servidor MCP ativo via stdio · projeto "${PROJECT_ID}"`);
}

main().catch((err) => {
  console.error("[cofre] erro fatal:", err);
  process.exit(1);
});
