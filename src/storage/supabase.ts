// Driver de storage Supabase (Postgres). Paridade de interface com o local.
// Memoria por projeto: toda operacao e escopada por project_id.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  ContextEntry,
  ContextInput,
  ContextKind,
  SourceSurface,
  SessionEntry,
  SessionInput,
  SessionStatus,
} from "../types.js";
import { DEFAULT_PROJECT_ID, localDateStamp, slugify } from "../config.js";

const url = process.env.SUPABASE_URL ?? "";
const key = process.env.SUPABASE_KEY ?? "";

// Client lazy: só é criado quando o driver supabase é de fato usado.
// Assim importar este módulo em modo local (default) não exige credenciais.
let _db: SupabaseClient | null = null;
function db(): SupabaseClient {
  if (!_db) {
    if (!url || !key) {
      throw new Error(
        "Supabase não configurado: COFRE_STORAGE=supabase requer SUPABASE_URL e SUPABASE_KEY.",
      );
    }
    _db = createClient(url, key);
  }
  return _db;
}

const TABLE = "contexts";
const SESSIONS = "sessions";

interface ContextRow {
  id: string;
  project_id: string;
  kind: ContextKind;
  capture: string | null;
  key: string | null;
  title: string | null;
  value: string;
  source: SourceSurface | null;
  session: string | null;
  refs: string[] | null;
  embedding: number[] | null;
  embedding_model: string | null;
  created_at: string;
  updated_at: string;
}

function rowToEntry(row: ContextRow): ContextEntry {
  return {
    id: row.id,
    projectId: row.project_id,
    kind: row.kind,
    capture: (row.capture as ContextEntry["capture"]) ?? "manual",
    key: row.key ?? undefined,
    title: row.title ?? undefined,
    value: row.value,
    source: row.source ?? undefined,
    session: row.session ?? undefined,
    refs: row.refs ?? undefined,
    embedding: row.embedding ?? undefined,
    embeddingModel: row.embedding_model ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toRow(input: ContextInput) {
  return {
    project_id: input.projectId,
    kind: input.kind,
    capture: input.capture ?? "manual",
    key: input.key ?? null,
    title: input.title ?? null,
    value: input.value,
    source: input.source ?? null,
    session: input.session ?? null,
    refs: input.refs ?? null,
    embedding: input.embedding ?? null,
    embedding_model: input.embeddingModel ?? null,
  };
}

export async function saveContext(input: ContextInput): Promise<ContextEntry> {
  const { data, error } = await db()
    .from(TABLE)
    .insert(toRow(input))
    .select()
    .single();

  if (error) throw new Error(`saveContext falhou: ${error.message}`);
  return rowToEntry(data as ContextRow);
}

export async function saveMany(inputs: ContextInput[]): Promise<ContextEntry[]> {
  const { data, error } = await db()
    .from(TABLE)
    .insert(inputs.map(toRow))
    .select();

  if (error) throw new Error(`saveMany falhou: ${error.message}`);
  return (data as ContextRow[]).map(rowToEntry);
}

export async function searchContext(input: {
  projectId: string;
  query?: string;
  kind?: ContextKind;
  limit?: number;
}): Promise<ContextEntry[]> {
  let q = db().from(TABLE).select("*").eq("project_id", input.projectId);

  if (input.kind) q = q.eq("kind", input.kind);
  if (input.query) {
    const safe = input.query.replace(/[%,()]/g, " ");
    q = q.or(`value.ilike.%${safe}%,key.ilike.%${safe}%,title.ilike.%${safe}%`);
  }

  const { data, error } = await q
    .order("created_at", { ascending: false })
    .limit(input.limit ?? 20);

  if (error) throw new Error(`searchContext falhou: ${error.message}`);
  return (data as ContextRow[]).map(rowToEntry);
}

export async function listContext(input: {
  projectId: string;
  limit?: number;
}): Promise<ContextEntry[]> {
  const { data, error } = await db()
    .from(TABLE)
    .select("*")
    .eq("project_id", input.projectId)
    .order("created_at", { ascending: false })
    .limit(input.limit ?? 50);

  if (error) throw new Error(`listContext falhou: ${error.message}`);
  return (data as ContextRow[]).map(rowToEntry);
}

export async function getEntry(id: string): Promise<ContextEntry | undefined> {
  const { data, error } = await db().from(TABLE).select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`getEntry falhou: ${error.message}`);
  return data ? rowToEntry(data as ContextRow) : undefined;
}

export async function updateEntry(
  id: string,
  patch: Partial<Pick<ContextEntry, "title" | "value" | "kind" | "refs" | "embedding" | "embeddingModel">>,
): Promise<ContextEntry | null> {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.title !== undefined) row.title = patch.title;
  if (patch.value !== undefined) row.value = patch.value;
  if (patch.kind !== undefined) row.kind = patch.kind;
  if (patch.refs !== undefined) row.refs = patch.refs;
  if (patch.embedding !== undefined) row.embedding = patch.embedding;
  if (patch.embeddingModel !== undefined) row.embedding_model = patch.embeddingModel;
  const { data, error } = await db().from(TABLE).update(row).eq("id", id).select().maybeSingle();
  if (error) throw new Error(`updateEntry falhou: ${error.message}`);
  return data ? rowToEntry(data as ContextRow) : null;
}

export async function getAllEntries(projectId: string): Promise<ContextEntry[]> {
  const { data, error } = await db().from(TABLE).select("*").eq("project_id", projectId);
  if (error) throw new Error(`getAllEntries falhou: ${error.message}`);
  return (data as ContextRow[]).map(rowToEntry);
}

// ----------------------------- sessões -----------------------------

interface SessionRow {
  id: string;
  project_id: string;
  title: string;
  summary: string;
  next_steps: string[] | null;
  decisions: string[] | null;
  files_changed: string[] | null;
  gotchas: string[] | null;
  status: SessionStatus | null;
  tags: string[] | null;
  source: SourceSurface | null;
  context_ids: string[] | null;
  embedding: number[] | null;
  embedding_model: string | null;
  created_at: string;
  updated_at: string;
}

function rowToSession(row: SessionRow): SessionEntry {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    summary: row.summary,
    nextSteps: row.next_steps ?? [],
    decisions: row.decisions ?? [],
    filesChanged: row.files_changed ?? [],
    gotchas: row.gotchas ?? [],
    status: row.status ?? "open",
    tags: row.tags ?? [],
    source: row.source ?? "code",
    contextIds: row.context_ids ?? [],
    embedding: row.embedding ?? undefined,
    embeddingModel: row.embedding_model ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function saveSession(input: SessionInput): Promise<SessionEntry> {
  // Mesma geração de id do driver local (data local + slug + anti-colisão).
  const base = `${localDateStamp()}-${slugify(input.title) || "sessao"}`;
  const { data: existing } = await db()
    .from(SESSIONS)
    .select("id")
    .like("id", `${base}%`);
  const taken = new Set((existing ?? []).map((r: { id: string }) => r.id));
  let id = base;
  let n = 2;
  while (taken.has(id)) id = `${base}-${n++}`;

  const row = {
    id,
    project_id: input.projectId ?? DEFAULT_PROJECT_ID,
    title: input.title,
    summary: input.summary,
    next_steps: input.nextSteps ?? [],
    decisions: input.decisions ?? [],
    files_changed: input.filesChanged ?? [],
    gotchas: input.gotchas ?? [],
    status: input.status ?? "open",
    tags: input.tags ?? [],
    source: input.source ?? "code",
    context_ids: input.contextIds ?? [],
    embedding: input.embedding ?? null,
    embedding_model: input.embeddingModel ?? null,
  };
  // insert (não upsert): colisão de PK falha explicitamente em vez de sobrescrever.
  const { data, error } = await db().from(SESSIONS).insert(row).select().single();
  if (error) throw new Error(`saveSession falhou: ${error.message}`);
  return rowToSession(data as SessionRow);
}

export async function getSession(id: string): Promise<SessionEntry | undefined> {
  const { data, error } = await db().from(SESSIONS).select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`getSession falhou: ${error.message}`);
  return data ? rowToSession(data as SessionRow) : undefined;
}

export async function listSessions(input: {
  projectId: string;
  limit?: number;
  status?: SessionStatus;
}): Promise<SessionEntry[]> {
  let q = db().from(SESSIONS).select("*").eq("project_id", input.projectId);
  if (input.status) q = q.eq("status", input.status);
  const { data, error } = await q
    .order("updated_at", { ascending: false })
    .limit(input.limit ?? 50);
  if (error) throw new Error(`listSessions falhou: ${error.message}`);
  return (data as SessionRow[]).map(rowToSession);
}

export async function searchSessions(input: {
  projectId: string;
  query?: string;
  status?: SessionStatus;
  tag?: string;
  limit?: number;
}): Promise<SessionEntry[]> {
  let q = db().from(SESSIONS).select("*").eq("project_id", input.projectId);
  if (input.status) q = q.eq("status", input.status);
  if (input.tag) q = q.contains("tags", [input.tag]);
  if (input.query) {
    // Tokeniza a query (espelha a "ponte pré-semântica" do driver local):
    // casa por QUALQUER termo, não só pela frase inteira como substring.
    const terms = input.query
      .replace(/[%,()]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 3)
      .slice(0, 8);
    const ors = (terms.length ? terms : [input.query.replace(/[%,()]/g, " ")])
      .flatMap((t) => [`title.ilike.%${t}%`, `summary.ilike.%${t}%`])
      .join(",");
    q = q.or(ors);
  }
  const { data, error } = await q
    .order("updated_at", { ascending: false })
    .limit(input.limit ?? 5);
  if (error) throw new Error(`searchSessions falhou: ${error.message}`);
  return (data as SessionRow[]).map(rowToSession);
}

export async function updateSession(
  id: string,
  patch: Partial<Omit<SessionEntry, "id" | "projectId" | "createdAt">>,
): Promise<SessionEntry | null> {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.title !== undefined) row.title = patch.title;
  if (patch.summary !== undefined) row.summary = patch.summary;
  if (patch.nextSteps !== undefined) row.next_steps = patch.nextSteps;
  if (patch.decisions !== undefined) row.decisions = patch.decisions;
  if (patch.filesChanged !== undefined) row.files_changed = patch.filesChanged;
  if (patch.gotchas !== undefined) row.gotchas = patch.gotchas;
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.tags !== undefined) row.tags = patch.tags;
  if (patch.contextIds !== undefined) row.context_ids = patch.contextIds;
  if (patch.embedding !== undefined) row.embedding = patch.embedding;
  if (patch.embeddingModel !== undefined) row.embedding_model = patch.embeddingModel;
  const { data, error } = await db().from(SESSIONS).update(row).eq("id", id).select().maybeSingle();
  if (error) throw new Error(`updateSession falhou: ${error.message}`);
  return data ? rowToSession(data as SessionRow) : null;
}

export async function deleteSession(id: string): Promise<boolean> {
  const { error } = await db().from(SESSIONS).delete().eq("id", id);
  if (error) throw new Error(`deleteSession falhou: ${error.message}`);
  return true;
}
