// Tipos e constantes puros (sem Node) — seguros pra client e server.
// Modelo dos 3 eixos: capture (como entrou) · kind (o que é) · source (de onde).

export type ContextKind =
  | "decision"
  | "finding"
  | "task"
  | "fact"
  | "preference"
  | "note";
export type SourceSurface = "code" | "cowork" | "chat";
export type CaptureMode = "manual" | "auto" | "import";
export type SessionStatus = "open" | "paused" | "done";

export interface SessionEntry {
  id: string;
  projectId: string;
  title: string;
  summary: string;
  nextSteps: string[];
  decisions: string[];
  filesChanged: string[];
  gotchas: string[];
  status: SessionStatus;
  tags: string[];
  source: SourceSurface;
  contextIds: string[];
  embedding?: number[];
  embeddingModel?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContextEntry {
  id: string;
  projectId: string;
  kind: ContextKind;
  capture: CaptureMode;
  key?: string;
  title?: string;
  value: string;
  source?: SourceSurface;
  session?: string;
  refs?: string[];
  embedding?: number[];
  createdAt: string;
  updatedAt: string;
}

export const SURFACES: Record<
  SourceSurface,
  { label: string; color: string; glyph: string }
> = {
  chat: { label: "Chat", color: "#a78bfa", glyph: "✶" },
  cowork: { label: "Cowork", color: "#38bdf8", glyph: "◆" },
  code: { label: "Code", color: "#34d399", glyph: "❯" },
};

export const KINDS: Record<ContextKind, { label: string; color: string }> = {
  decision: { label: "Decisão", color: "#c4b5fd" },
  finding: { label: "Descoberta", color: "#6ee7b7" },
  task: { label: "Tarefa", color: "#f0abfc" },
  fact: { label: "Fato", color: "#fcd34d" },
  preference: { label: "Preferência", color: "#fda4af" },
  note: { label: "Nota", color: "#cbd5e1" },
};

export const CAPTURE: Record<
  CaptureMode,
  { label: string; glyph: string; hint: string }
> = {
  manual: { label: "Manual", glyph: "✎", hint: "Você salvou de propósito" },
  auto: { label: "Automática", glyph: "◴", hint: "O Claude detectou e guardou" },
  import: { label: "Importada", glyph: "↓", hint: "Trazida de fora do cofre" },
};

export const ALL_KINDS = Object.keys(KINDS) as ContextKind[];

export const SESSION_STATUS: Record<
  SessionStatus,
  { label: string; color: string }
> = {
  open: { label: "Aberta", color: "#34d399" },
  paused: { label: "Pausada", color: "#fcd34d" },
  done: { label: "Concluída", color: "#8b8d98" },
};

/** Tempo relativo humano em PT-BR. `now` injetável pra testes. */
export function relativeTime(iso: string, now: number = Date.now()): string {
  const diff = now - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.floor(h / 24);
  if (d === 1) return "ontem";
  if (d < 7) return `há ${d} dias`;
  const w = Math.floor(d / 7);
  if (w < 5) return `há ${w} sem`;
  const mo = Math.floor(d / 30);
  return `há ${mo} ${mo === 1 ? "mês" : "meses"}`;
}
