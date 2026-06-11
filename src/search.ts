// Ranking híbrido de sessões: keyword (sobreposição de termos) + semântico
// (cosseno de embeddings), fundidos por Reciprocal Rank Fusion (RRF).
// Keyword acerta termos exatos (nomes, libs); semântico acerta intenção/paráfrase.

import type { SessionEntry } from "./types.js";
import { embed, cosine } from "./embed.js";

function norm(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/** Itens mais similares a um vetor (conexão semântica). */
export function topSimilar<T extends { embedding?: number[] }>(
  vec: number[],
  items: T[],
  k: number,
  threshold = 0,
): { item: T; score: number }[] {
  return items
    .filter((i) => i.embedding && i.embedding.length)
    .map((i) => ({ item: i, score: cosine(vec, i.embedding!) }))
    .filter((x) => x.score >= threshold)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

function keywordRank(query: string, sessions: SessionEntry[]): string[] {
  const terms = norm(query).split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
  if (!terms.length) return [];
  return sessions
    .map((s) => {
      const hay = norm([s.title, s.summary, ...s.nextSteps, ...s.tags].join(" "));
      const score = terms.reduce((n, t) => n + (hay.includes(t) ? 1 : 0), 0);
      return { id: s.id, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.id);
}

/** Retorna as sessões ranqueadas por relevância híbrida (mais relevante primeiro). */
export async function rankSessions(
  query: string,
  sessions: SessionEntry[],
  limit: number,
): Promise<SessionEntry[]> {
  const q = query.trim();
  if (!q) return sessions.slice(0, limit);

  const byId = new Map(sessions.map((s) => [s.id, s]));
  const kw = keywordRank(q, sessions);

  // semântico (se houver embedder + sessões com embedding)
  let sem: string[] = [];
  const qv = await embed(q, "query");
  if (qv) {
    sem = sessions
      .filter((s) => s.embedding && s.embedding.length)
      .map((s) => ({ id: s.id, score: cosine(qv, s.embedding!) }))
      .sort((a, b) => b.score - a.score)
      .map((x) => x.id);
  }

  // Reciprocal Rank Fusion
  const K = 60;
  const fused = new Map<string, number>();
  kw.forEach((id, i) => fused.set(id, (fused.get(id) ?? 0) + 1 / (K + i + 1)));
  sem.forEach((id, i) => fused.set(id, (fused.get(id) ?? 0) + 1 / (K + i + 1)));

  const ranked = [...fused.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => byId.get(id))
    .filter((s): s is SessionEntry => Boolean(s));

  if (ranked.length > 0) return ranked.slice(0, limit);

  // fallback duro: substring direta, senão as mais recentes
  const ql = norm(q);
  const sub = sessions.filter((s) => norm(`${s.title} ${s.summary}`).includes(ql));
  return (sub.length ? sub : sessions).slice(0, limit);
}
