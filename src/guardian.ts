// O GUARDIÃO — a camada de inteligência que faz o cofre PENSAR entre superfícies.
// Em vez de só guardar e devolver (cofre passivo), ele varre tudo que Chat,
// Cowork e Code registraram e revela o que um humano malabarista das 3 não vê:
//   - TENSÕES: decisões que se contradizem entre superfícies
//   - FIOS SOLTOS: algo começado numa superfície e abandonado
//   - CONEXÕES não-óbvias entre superfícies
// É o fosso contra a Anthropic fechar o gap: memória nativa guarda; ela não cura.
// Grátis (claude -p via assinatura); degrada pra panorama factual sem IA.

import { askClaudeJSON } from "./claude-cli.js";
import type { ContextEntry, SessionEntry } from "./types.js";

export interface Tension {
  a: string;
  b: string;
  surfaces: string;
  why: string;
}

export interface GuardianAudit {
  /** false = rodou sem o juízo de IA (só panorama factual) */
  available: boolean;
  state: string;
  tensions: Tension[];
  looseThreads: string[];
  insights: string[];
  bySurface: Record<string, number>;
}

const LABEL: Record<string, string> = { code: "Code", cowork: "Cowork", chat: "Chat" };

function digest(sessions: SessionEntry[], entries: ContextEntry[]): string {
  const lines: string[] = [];
  for (const s of sessions) {
    const sf = LABEL[s.source] ?? s.source;
    lines.push(`[${sf}] SESSAO "${s.title}" (${s.status}): ${s.summary.replace(/\s+/g, " ").slice(0, 260)}`);
    if (s.nextSteps?.length) lines.push(`   proximos: ${s.nextSteps.slice(0, 4).join(" | ")}`);
    if (s.decisions?.length) lines.push(`   decisoes: ${s.decisions.slice(0, 4).join(" | ")}`);
  }
  for (const e of entries) {
    const sf = LABEL[e.source ?? "code"] ?? (e.source ?? "code");
    const title = e.title ? `"${e.title}" ` : "";
    lines.push(`[${sf}] ${e.kind.toUpperCase()} ${title}: ${e.value.replace(/\s+/g, " ").slice(0, 220)}`);
  }
  let out = lines.join("\n");
  if (out.length > 42000) out = out.slice(0, 42000) + "\n…[truncado]";
  return out;
}

function counts(sessions: SessionEntry[], entries: ContextEntry[]): Record<string, number> {
  const m: Record<string, number> = { code: 0, cowork: 0, chat: 0 };
  for (const s of sessions) m[s.source] = (m[s.source] ?? 0) + 1;
  for (const e of entries) {
    const k = e.source ?? "code";
    m[k] = (m[k] ?? 0) + 1;
  }
  return m;
}

function strArr(v: unknown, n = 8): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => String(x).trim()).filter(Boolean).slice(0, n);
}

// Instrução em UMA linha, ASCII puro (sem " % ! nem quebras) — sobrevive ao
// quoting do cmd.exe quando vira argumento do `claude -p` no Windows.
const INSTRUCTION =
  "You are the GUARDIAN of a cross-surface project memory (the cofre) shared across Claude Chat, Cowork and Code. The input lists memories and sessions; each line is tagged with its origin surface in brackets like [Code], [Cowork], [Chat]. Reason ACROSS the surfaces and reveal what a human juggling the three would miss. Respond with ONLY a single JSON object (no markdown, no prose around it) with exactly these keys: state (one paragraph in Brazilian Portuguese synthesizing the current state of the project mind across all surfaces), tensions (array of objects, each with keys a, b, surfaces, why, where a and b are two items that CONTRADICT or pull in opposite directions, preferably registered in DIFFERENT surfaces, surfaces is a short string naming which surfaces, and why explains the tension in Brazilian Portuguese citing the real titles), looseThreads (array of strings in Brazilian Portuguese: things started or decided in one surface with no visible follow-through), insights (array of strings in Brazilian Portuguese: non-obvious connections worth surfacing, ideally linking different surfaces). Be specific and cite the actual titles from the input. Do not invent items that are not there. If a category has nothing real, return an empty array.";

export async function auditCofre(
  sessions: SessionEntry[],
  entries: ContextEntry[],
): Promise<GuardianAudit> {
  const bySurface = counts(sessions, entries);
  const total = sessions.length + entries.length;
  if (total === 0) {
    return { available: true, state: "O cofre está vazio — nada pra auditar ainda.", tensions: [], looseThreads: [], insights: [], bySurface };
  }

  const judged = await askClaudeJSON<{
    state?: unknown;
    tensions?: unknown;
    looseThreads?: unknown;
    insights?: unknown;
  }>(INSTRUCTION, digest(sessions, entries), { model: "haiku", timeoutMs: 120_000 });

  if (!judged) {
    const sf = Object.entries(bySurface)
      .filter(([, n]) => n > 0)
      .map(([s, n]) => `${LABEL[s] ?? s}: ${n}`)
      .join(" · ");
    return {
      available: false,
      state: `Panorama factual (sem juízo de IA — tenha o Claude Code no PATH ou defina ANTHROPIC_API_KEY pra ligar o Guardião): ${total} itens no cofre · ${sf}.`,
      tensions: [],
      looseThreads: [],
      insights: [],
      bySurface,
    };
  }

  const tensions: Tension[] = Array.isArray(judged.tensions)
    ? (judged.tensions as unknown[])
        .slice(0, 8)
        .map((raw) => {
          const t = (raw ?? {}) as Record<string, unknown>;
          return {
            a: String(t.a ?? "").trim(),
            b: String(t.b ?? "").trim(),
            surfaces: String(t.surfaces ?? "").trim(),
            why: String(t.why ?? "").trim(),
          };
        })
        .filter((t) => t.why)
    : [];

  return {
    available: true,
    state: String(judged.state ?? "").trim() || "Sem síntese.",
    tensions,
    looseThreads: strArr(judged.looseThreads),
    insights: strArr(judged.insights),
    bySurface,
  };
}

/** Render markdown da auditoria (pra resposta da tool MCP). */
export function formatAudit(a: GuardianAudit): string {
  const p: string[] = ["# 🛡️ Guardião do cofre — auditoria cross-surface"];
  const sf = Object.entries(a.bySurface)
    .filter(([, n]) => n > 0)
    .map(([s, n]) => `${LABEL[s] ?? s} ${n}`)
    .join(" · ");
  if (sf) p.push(`_${sf}_`);
  p.push("", "## Estado da mente do projeto", a.state);
  if (a.tensions.length) {
    p.push("", "## ⚠️ Tensões cross-surface");
    for (const t of a.tensions) p.push(`- **${t.a}** ✕ **${t.b}**${t.surfaces ? ` (${t.surfaces})` : ""}\n  ${t.why}`);
  }
  if (a.looseThreads.length) {
    p.push("", "## 🧵 Fios soltos");
    for (const l of a.looseThreads) p.push(`- ${l}`);
  }
  if (a.insights.length) {
    p.push("", "## 💡 Conexões não-óbvias");
    for (const i of a.insights) p.push(`- ${i}`);
  }
  if (!a.tensions.length && !a.looseThreads.length && !a.insights.length && a.available) {
    p.push("", "_Nenhuma tensão ou fio solto detectado — o cérebro está coerente entre as superfícies._");
  }
  return p.join("\n");
}
