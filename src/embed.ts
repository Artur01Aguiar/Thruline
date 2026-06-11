// Embeddings locais via Transformers.js (multilingual-e5-small, 384d, ONNX).
// 100% local, sem custo, sem API key. Degrada pra null se indisponível
// (a busca cai pro keyword) — nunca quebra o cofre.
//
// e5 exige prefixo: "query:" pra busca, "passage:" pra documento.

export const EMBED_MODEL = "Xenova/multilingual-e5-small";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let pipePromise: Promise<any> | null = null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function getPipe(): Promise<any> {
  if (!pipePromise) {
    pipePromise = import("@xenova/transformers")
      .then(({ pipeline }) => pipeline("feature-extraction", EMBED_MODEL))
      .catch(() => null);
  }
  return pipePromise;
}

export async function embed(
  text: string,
  kind: "query" | "passage" = "passage",
): Promise<number[] | null> {
  try {
    const pipe = await getPipe();
    if (!pipe) return null;
    const out = await pipe(`${kind}: ${text}`, { pooling: "mean", normalize: true });
    return Array.from(out.data as Float32Array);
  } catch {
    return null;
  }
}

/** Cosseno. Vetores já vêm normalizados (normalize:true), então é só o dot. */
export function cosine(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let s = 0;
  for (let i = 0; i < n; i++) s += a[i] * b[i];
  return s;
}
