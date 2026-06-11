// Formata entradas do cofre como texto legivel pra resposta das tools MCP.

import type { ContextEntry, SessionEntry } from "./types.js";

export function formatEntries(entries: ContextEntry[]): string {
  if (entries.length === 0) {
    return "Nenhum contexto encontrado no cofre deste projeto.";
  }

  const linhas = entries.map((e) => {
    const label = e.key ? ` [${e.key}]` : "";
    const src = e.source ? ` · via ${e.source}` : "";
    const quando = e.createdAt.slice(0, 10);
    const id = e.id.slice(0, 8);
    return `• ${e.kind}${label}${src} (${quando}, #${id})\n  ${e.value}`;
  });

  const cabecalho = `${entries.length} entrada(s) no cofre:\n`;
  return cabecalho + linhas.join("\n\n");
}

/** Índice enxuto de sessões (1 linha/item) — pra buscar/listar. */
export function formatSessionIndex(sessions: SessionEntry[]): string {
  if (sessions.length === 0) {
    return "Nenhuma sessão no cofre deste projeto.";
  }
  const linhas = sessions.map((s) => {
    const resumo = s.summary.replace(/\s+/g, " ").slice(0, 90);
    const passos = s.nextSteps.length ? ` · ${s.nextSteps.length} próximos passos` : "";
    return `• ${s.id} · ${s.title} [${s.status}]${passos}\n  ${resumo}${s.summary.length > 90 ? "…" : ""}`;
  });
  return `${sessions.length} sessão(ões):\n` + linhas.join("\n\n");
}

/** Bloco completo de uma sessão pronto pra retomar (injeção no contexto). */
export function formatSessionFull(
  s: SessionEntry,
  linked: ContextEntry[],
): string {
  const bullets = (arr: string[]) =>
    arr.length ? arr.map((x) => `  - ${x}`).join("\n") : "  (nenhum)";
  const parts: string[] = [
    `# Retomando sessão: ${s.title}`,
    `id: ${s.id} · status: ${s.status} · origem: ${s.source} · atualizada em ${s.updatedAt.slice(0, 10)}`,
    ``,
    `## Resumo`,
    s.summary,
    ``,
    `## Próximos passos`,
    bullets(s.nextSteps),
  ];
  if (s.decisions.length) parts.push(``, `## Decisões`, bullets(s.decisions));
  if (s.filesChanged.length) parts.push(``, `## Arquivos alterados`, bullets(s.filesChanged));
  if (s.gotchas.length) parts.push(``, `## Armadilhas`, bullets(s.gotchas));
  if (linked.length) {
    parts.push(``, `## Memórias vinculadas`);
    for (const e of linked) {
      parts.push(`  - [${e.kind}] ${e.title ?? ""}: ${e.value}`);
    }
  }
  const faltando = s.contextIds.length - linked.length;
  if (faltando > 0) {
    parts.push(``, `(${faltando} memória(s) vinculada(s) não encontrada(s) — referência quebrada.)`);
  }
  parts.push(``, `→ Continue daqui. Foque nos próximos passos acima.`);
  return parts.join("\n");
}
