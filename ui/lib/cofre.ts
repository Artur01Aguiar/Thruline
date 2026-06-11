// SERVER-ONLY: lê e escreve o MESMO arquivo que o servidor MCP grava
// (.cofre/data.json). É isso que torna a continuidade real.
// Importado só por server components e API routes — nunca pelo client.

import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { randomUUID } from "node:crypto";
import type {
  ContextEntry,
  CaptureMode,
  SourceSurface,
  SessionEntry,
  SessionStatus,
} from "./shared.js";
import * as SB from "./supabase-store";

interface Store {
  entries: ContextEntry[];
  sessions: SessionEntry[];
}

function resolveDataFile(): string {
  if (process.env.COFRE_DATA_FILE) return process.env.COFRE_DATA_FILE;
  let dir = process.cwd();
  for (let i = 0; i < 6; i++) {
    const candidate = join(dir, ".cofre", "data.json");
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return join(process.cwd(), "..", ".cofre", "data.json");
}

async function readStore(): Promise<Store> {
  try {
    const raw = await readFile(resolveDataFile(), "utf8");
    const parsed = JSON.parse(raw) as Partial<Store>;
    return { entries: parsed.entries ?? [], sessions: parsed.sessions ?? [] };
  } catch {
    return { entries: [], sessions: [] };
  }
}

export async function readEntries(): Promise<ContextEntry[]> {
  if (SB.ACTIVE) return SB.readEntries();
  const { entries } = await readStore();
  return entries.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export interface NewMemory {
  title?: string;
  value: string;
  kind: ContextEntry["kind"];
  key?: string;
}

export async function appendEntries(
  items: NewMemory[],
  meta: {
    capture: CaptureMode;
    source?: SourceSurface;
    session?: string;
    projectId?: string;
  },
): Promise<ContextEntry[]> {
  if (SB.ACTIVE) return SB.appendEntries(items, meta);
  const store = await readStore();
  const now = new Date().toISOString();
  const created: ContextEntry[] = items
    .filter((it) => it.value && it.value.trim())
    .map((it) => ({
      id: randomUUID(),
      projectId: meta.projectId ?? "cofre-do-claude",
      kind: it.kind,
      capture: meta.capture,
      key: it.key,
      title: it.title,
      value: it.value.trim(),
      source: meta.source,
      session: meta.session,
      createdAt: now,
      updatedAt: now,
    }));
  store.entries.push(...created);
  await persist(store);
  return created;
}

async function persist(store: Store): Promise<void> {
  const file = resolveDataFile();
  await mkdir(dirname(file), { recursive: true });
  // Escrita atômica (temp + rename) pra não corromper o cofre compartilhado.
  const tmp = `${file}.tmp`;
  await writeFile(tmp, JSON.stringify(store, null, 2), "utf8");
  await rename(tmp, file);
}

export type EntryPatch = Partial<
  Pick<ContextEntry, "title" | "value" | "kind" | "refs">
>;

export async function updateEntry(
  id: string,
  patch: EntryPatch,
): Promise<ContextEntry | null> {
  if (SB.ACTIVE) return SB.updateEntry(id, patch);
  const store = await readStore();
  const e = store.entries.find((x) => x.id === id);
  if (!e) return null;
  if (patch.title !== undefined) e.title = patch.title || undefined;
  if (patch.value !== undefined) e.value = patch.value;
  if (patch.kind !== undefined) e.kind = patch.kind;
  if (patch.refs !== undefined) {
    // dedup + remove auto-referência + só ids existentes
    const ids = new Set(store.entries.map((x) => x.id));
    e.refs = Array.from(new Set(patch.refs)).filter(
      (r) => r !== id && ids.has(r),
    );
  }
  e.updatedAt = new Date().toISOString();
  await persist(store);
  return e;
}

export async function deleteEntry(id: string): Promise<boolean> {
  if (SB.ACTIVE) return SB.deleteEntry(id);
  const store = await readStore();
  const before = store.entries.length;
  store.entries = store.entries.filter((x) => x.id !== id);
  // limpa refs penduradas pra essa memória
  for (const e of store.entries) {
    if (e.refs?.includes(id)) e.refs = e.refs.filter((r) => r !== id);
  }
  if (store.entries.length === before) return false;
  await persist(store);
  return true;
}

// ----------------------------- sessões -----------------------------

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export async function readSessions(): Promise<SessionEntry[]> {
  if (SB.ACTIVE) return SB.readSessions();
  const { sessions } = await readStore();
  return sessions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getSession(id: string): Promise<SessionEntry | null> {
  if (SB.ACTIVE) return SB.getSession(id);
  const { sessions } = await readStore();
  return sessions.find((s) => s.id === id) ?? null;
}

export interface NewSession {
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
}

export async function appendSession(input: NewSession): Promise<SessionEntry> {
  if (SB.ACTIVE) return SB.appendSession(input);
  const store = await readStore();
  const date = new Date().toISOString().slice(0, 10);
  const base = `${date}-${slugify(input.title) || "sessao"}`;
  let id = base;
  let n = 2;
  const taken = new Set(store.sessions.map((s) => s.id));
  while (taken.has(id)) id = `${base}-${n++}`;
  const now = new Date().toISOString();
  const session: SessionEntry = {
    id,
    projectId: "cofre-do-claude",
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
    createdAt: now,
    updatedAt: now,
  };
  store.sessions.push(session);
  await persist(store);
  return session;
}

export type SessionPatch = Partial<
  Pick<
    SessionEntry,
    | "title"
    | "summary"
    | "nextSteps"
    | "decisions"
    | "filesChanged"
    | "gotchas"
    | "status"
    | "tags"
    | "contextIds"
  >
>;

export async function updateSession(
  id: string,
  patch: SessionPatch,
): Promise<SessionEntry | null> {
  if (SB.ACTIVE) return SB.updateSession(id, patch);
  const store = await readStore();
  const s = store.sessions.find((x) => x.id === id);
  if (!s) return null;
  Object.assign(s, patch, { updatedAt: new Date().toISOString() });
  await persist(store);
  return s;
}

export async function clearAll(): Promise<void> {
  if (SB.ACTIVE) return SB.clearAll();
  await persist({ entries: [], sessions: [] });
}

export async function deleteSession(id: string): Promise<boolean> {
  if (SB.ACTIVE) return SB.deleteSession(id);
  const store = await readStore();
  const before = store.sessions.length;
  store.sessions = store.sessions.filter((s) => s.id !== id);
  if (store.sessions.length === before) return false;
  await persist(store);
  return true;
}
