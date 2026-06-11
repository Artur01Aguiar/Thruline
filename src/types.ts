// Tipos compartilhados do cofre.
//
// Duas entidades convivem:
//  - ContextEntry  → memória atômica (decisão, descoberta, etc).
//  - SessionEntry  → sessão de trabalho retomável (resumo + próximos passos).
//    A sessão é a unidade que o usuário "retoma" em qualquer superfície.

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
  embeddingModel?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContextInput {
  projectId: string;
  kind: ContextKind;
  capture?: CaptureMode;
  key?: string;
  title?: string;
  value: string;
  source?: SourceSurface;
  session?: string;
  refs?: string[];
  embedding?: number[];
  embeddingModel?: string;
}

/** Sessão de trabalho retomável — o estado comprimido de um thread. */
export interface SessionEntry {
  /** slug humano e estável: `YYYY-MM-DD-titulo` (ex.: "2026-05-30-cofre-fatia-1") */
  id: string;
  projectId: string;
  title: string;
  /** resumo COMPRIMIDO da sessão (não o transcript cru) */
  summary: string;
  /** próximos passos inequívocos — principal sinal de retomada */
  nextSteps: string[];
  decisions: string[];
  filesChanged: string[];
  gotchas: string[];
  status: SessionStatus;
  tags: string[];
  source: SourceSurface;
  /** ids de ContextEntry capturadas durante a sessão (ligação unidirecional) */
  contextIds: string[];
  // --- fundação da busca semântica (Fase 3; vazio até lá) ---
  embedding?: number[];
  embeddingModel?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SessionInput {
  projectId?: string;
  title: string;
  summary: string;
  nextSteps?: string[];
  decisions?: string[];
  filesChanged?: string[];
  gotchas?: string[];
  status?: SessionStatus;
  tags?: string[];
  source?: SourceSurface;
  contextIds?: string[];
  embedding?: number[];
  embeddingModel?: string;
}
