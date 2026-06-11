// Backfill de embeddings: embeda as sessões que ainda não têm vetor.
// Roda no storage selecionado (local OU supabase via .env). Uso: npm run embed

import { PROJECT_ID } from "./config.js";
import { listSessions, updateSession, getAllEntries, updateEntry } from "./storage/index.js";
import { embed, EMBED_MODEL } from "./embed.js";

async function main() {
  // sessões
  const sessions = await listSessions({ projectId: PROJECT_ID, limit: 500 });
  const ps = sessions.filter((s) => !s.embedding || !s.embedding.length);
  // memórias
  const entries = await getAllEntries(PROJECT_ID);
  const pe = entries.filter((e) => !e.embedding || !e.embedding.length);
  console.log(`sessões: ${ps.length} pendentes · memórias: ${pe.length} pendentes`);

  let done = 0;
  for (const s of ps) {
    const vec = await embed(`${s.title}. ${s.summary}`, "passage");
    if (!vec) { console.error("embedder indisponível — abortando."); return; }
    await updateSession(s.id, { embedding: vec, embeddingModel: EMBED_MODEL });
    done++; console.log(`  ✓ sessão ${s.id}`);
  }
  for (const e of pe) {
    const vec = await embed(`${e.title ?? ""}. ${e.value}`, "passage");
    if (!vec) { console.error("embedder indisponível — abortando."); return; }
    await updateEntry(e.id, { embedding: vec, embeddingModel: EMBED_MODEL });
    done++; console.log(`  ✓ memória ${e.id.slice(0, 8)}`);
  }
  console.log(`Embeddings gravados: ${done}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
