// Resolve onde fica o arquivo de dados local do cofre.
// O MCP server (rodando na raiz) e a UI Next (rodando em ui/) precisam
// apontar pro MESMO arquivo — e dai que vem a continuidade cross-surface.

import { existsSync } from "node:fs";
import { join, dirname } from "node:path";

/**
 * Acha o arquivo .cofre/data.json subindo a partir de um diretorio base.
 * Ordem: env COFRE_DATA_FILE > .cofre/data.json mais proximo subindo a arvore
 * > <base>/.cofre/data.json (cria ali se nada for encontrado).
 */
export function resolveDataFile(base: string = process.cwd()): string {
  if (process.env.COFRE_DATA_FILE) return process.env.COFRE_DATA_FILE;

  let dir = base;
  for (let i = 0; i < 6; i++) {
    const candidate = join(dir, ".cofre", "data.json");
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return join(base, ".cofre", "data.json");
}
