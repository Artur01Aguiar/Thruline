// Driver de storage LOCAL (arquivo JSON). Zero dependencia externa — roda ja.
// Mesma interface do driver Supabase, pra trocar sem mexer nas tools.
// O arquivo e compartilhado com a UI: o que o MCP grava aqui, a UI le.

import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import type {
  ContextEntry,
  ContextInput,
  ContextKind,
  SessionEntry,
  SessionInput,
  SessionStatus,
} from "../types.js";
import { resolveDataFile } from "./paths.js";
import { DEFAULT_PROJECT_ID, makeSessionId } from "../config.js";

interface Store {
  entries: ContextEntry[];
  sessions: SessionEntry[];
}

const DATA_FILE = resolveDataFile();

async function read(): Promise<Store> {
  try {
    const raw = await readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<Store>;
    return { entries: parsed.entries ?? [], sessions: parsed.sessions ?? [] };
  } catch {
    return { entries: [], sessions: [] };
  }
}

async function write(store: Store): Promise<void> {
  await mkdir(dirname(DATA_FILE), { recursive: true });
  // Escrita atômica: grava num tmp e renomeia por cima (rename é atômico no
  // mesmo volume e, no Node/Windows, sobrescreve). Evita corromper o cofre se
  // o processo morrer no meio — e o read() trata JSON inválido como vazio.
  const tmp = `${DATA_FILE}.tmp`;
  await writeFile(tmp, JSON.stringify(store, null, 2), "utf8");
  await rename(tmp, DATA_FILE);
}

// ----------------------------- memórias -----------------------------

function toEntry(input: ContextInput): ContextEntry {
  const now = new Date().toISOString();
  return {
    id: randomUUID(),
    projectId: input.projectId,
    kind: input.kind,
    capture: input.capture ?? "manual",
    key: input.key,
    title: input.title,
    value: input.value,
    source: input.source,
    session: input.session,
    refs: input.refs,
    embedding: input.embedding,
    embeddingModel: input.embeddingModel,
    createdAt: now,
    updatedAt: now,
  };
}

export async function saveContext(input: ContextInput): Promise<ContextEntry> {
  const store = await read();
  const entry = toEntry(input);
  store.entries.push(entry);
  await write(store);
  return entry;
}

export async function saveMany(inputs: ContextInput[]): Promise<ContextEntry[]> {
  const store = await read();
  const created = inputs.map(toEntry);
  store.entries.push(...created);
  await write(store);
  return created;
}

export async function searchContext(input: {
  projectId: string;
  query?: string;
  kind?: ContextKind;
  limit?: number;
}): Promise<ContextEntry[]> {
  const store = await read();
  const q = input.query?.toLowerCase();
  const found = store.entries
    .filter((e) => e.projectId === input.projectId)
    .filter((e) => (input.kind ? e.kind === input.kind : true))
    .filter((e) =>
      q
        ? [e.value, e.key, e.title].some((f) => f?.toLowerCase().includes(q))
        : true,
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return found.slice(0, input.limit ?? 20);
}

export async function listContext(input: {
  projectId: string;
  limit?: number;
}): Promise<ContextEntry[]> {
  const store = await read();
  return store.entries
    .filter((e) => e.projectId === input.projectId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, input.limit ?? 50);
}

export async function getEntry(id: string): Promise<ContextEntry | undefined> {
  const store = await read();
  return store.entries.find((e) => e.id === id);
}

export async function updateEntry(
  id: string,
  patch: Partial<Pick<ContextEntry, "title" | "value" | "kind" | "refs" | "embedding" | "embeddingModel">>,
): Promise<ContextEntry | null> {
  const store = await read();
  const e = store.entries.find((x) => x.id === id);
  if (!e) return null;
  Object.assign(e, patch, { updatedAt: new Date().toISOString() });
  await write(store);
  return e;
}

export async function getAllEntries(projectId: string): Promise<ContextEntry[]> {
  const store = await read();
  return store.entries.filter((e) => e.projectId === projectId);
}

// ----------------------------- sessões -----------------------------

function toSession(input: SessionInput, existing: SessionEntry[]): SessionEntry {
  const now = new Date().toISOString();
  return {
    id: makeSessionId(input.title, existing.map((s) => s.id)),
    projectId: input.projectId ?? DEFAULT_PROJECT_ID,
    title: input.title,
    summary: input.summary,
    nextSteps: input.nextSteps ?? [],
    decisions: input.decisions ?? [],
    filesChanged: input.filesChanged ?? [],
    gotchas: input.gotchas ?? [],
    status: input.status ?? "open",
    tags: input.tags ?? [],
    source: input.source ?? "code",
    contextIds: input.contextIds ?? [],
    embedding: input.embedding,
    embeddingModel: input.embeddingModel,
    createdAt: now,
    updatedAt: now,
  };
}

export async function saveSession(input: SessionInput): Promise<SessionEntry> {
  const store = await read();
  const session = toSession(input, store.sessions);
  store.sessions.push(session);
  await write(store);
  return session;
}

export async function getSession(id: string): Promise<SessionEntry | undefined> {
  const store = await read();
  return store.sessions.find((s) => s.id === id);
}

export async function listSessions(input: {
  projectId: string;
  limit?: number;
  status?: SessionStatus;
}): Promise<SessionEntry[]> {
  const store = await read();
  return store.sessions
    .filter((s) => s.projectId === input.projectId)
    .filter((s) => (input.status ? s.status === input.status : true))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, input.limit ?? 50);
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

export async function searchSessions(input: {
  projectId: string;
  query?: string;
  status?: SessionStatus;
  tag?: string;
  limit?: number;
}): Promise<SessionEntry[]> {
  const store = await read();
  const limit = input.limit ?? 5;
  const pool = store.sessions
    .filter((s) => s.projectId === input.projectId)
    .filter((s) => (input.status ? s.status === input.status : true))
    .filter((s) => (input.tag ? s.tags.includes(input.tag) : true));

  const q = input.query?.trim();
  if (q) {
    // Ponte pré-semântica: tokeniza a query e ranqueia por sobreposição de
    // termos (assim "continua aquela pesquisa de memória" casa o título certo,
    // mesmo sem ser substring exata). Embeddings entram na Fase 3.
    const terms = norm(q)
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3);
    if (terms.length) {
      return pool
        .map((s) => {
          const hay = norm([s.title, s.summary, ...s.nextSteps, ...s.tags].join(" "));
          const score = terms.reduce((n, t) => n + (hay.includes(t) ? 1 : 0), 0);
          return { s, score };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score || b.s.updatedAt.localeCompare(a.s.updatedAt))
        .slice(0, limit)
        .map((x) => x.s);
    }
  }

  return pool
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, limit);
}

export async function updateSession(
  id: string,
  patch: Partial<Omit<SessionEntry, "id" | "projectId" | "createdAt">>,
): Promise<SessionEntry | null> {
  const store = await read();
  const s = store.sessions.find((x) => x.id === id);
  if (!s) return null;
  Object.assign(s, patch, { updatedAt: new Date().toISOString() });
  await write(store);
  return s;
}

export async function deleteSession(id: string): Promise<boolean> {
  const store = await read();
  const before = store.sessions.length;
  store.sessions = store.sessions.filter((s) => s.id !== id);
  if (store.sessions.length === before) return false;
  await write(store);
  return true;
}
