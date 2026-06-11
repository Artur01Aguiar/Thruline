// SERVER-ONLY: implementação Supabase do store da UI.
// Usada quando COFRE_STORAGE=supabase (o painel vira a janela web do cofre na nuvem).

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { ContextEntry, SessionEntry, SessionStatus } from "./shared.js";
import type { NewMemory, EntryPatch, NewSession, SessionPatch } from "./cofre.js";

const PROJECT = process.env.PROJECT_ID ?? "cofre-do-claude";

let _db: SupabaseClient | null = null;
function db(): SupabaseClient {
  if (!_db) {
    _db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_KEY!);
  }
  return _db;
}

// deno-style row mappers
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toEntry(r: any): ContextEntry {
  return {
    id: r.id, projectId: r.project_id, kind: r.kind, capture: r.capture ?? "manual",
    key: r.key ?? undefined, title: r.title ?? undefined, value: r.value,
    source: r.source ?? undefined, session: r.session ?? undefined, refs: r.refs ?? undefined,
    embedding: r.embedding ?? undefined,
    createdAt: r.created_at, updatedAt: r.updated_at,
  };
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toSession(r: any): SessionEntry {
  return {
    id: r.id, projectId: r.project_id, title: r.title, summary: r.summary,
    nextSteps: r.next_steps ?? [], decisions: r.decisions ?? [], filesChanged: r.files_changed ?? [],
    gotchas: r.gotchas ?? [], status: r.status ?? "open", tags: r.tags ?? [],
    source: r.source ?? "code", contextIds: r.context_ids ?? [],
    embedding: r.embedding ?? undefined,
    createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

function slugify(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}
function localDateStamp(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: process.env.COFRE_TZ ?? "America/Recife" }).format(new Date());
}

// ----- memórias -----
export async function readEntries(): Promise<ContextEntry[]> {
  const { data } = await db().from("contexts").select("*").eq("project_id", PROJECT)
    .order("created_at", { ascending: true });
  return (data ?? []).map(toEntry);
}

export async function appendEntries(items: NewMemory[], meta: {
  capture: "manual" | "auto" | "import"; source?: "code" | "cowork" | "chat"; session?: string;
}): Promise<ContextEntry[]> {
  const rows = items.filter((it) => it.value?.trim()).map((it) => ({
    project_id: PROJECT, kind: it.kind, capture: meta.capture, key: it.key ?? null,
    title: it.title ?? null, value: it.value.trim(), source: meta.source ?? null, session: meta.session ?? null,
  }));
  if (!rows.length) return [];
  const { data, error } = await db().from("contexts").insert(rows).select();
  if (error) throw new Error(error.message);
  return (data ?? []).map(toEntry);
}

export async function updateEntry(id: string, patch: EntryPatch): Promise<ContextEntry | null> {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.title !== undefined) row.title = patch.title || null;
  if (patch.value !== undefined) row.value = patch.value;
  if (patch.kind !== undefined) row.kind = patch.kind;
  if (patch.refs !== undefined) row.refs = patch.refs;
  const { data, error } = await db().from("contexts").update(row).eq("id", id).select().maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toEntry(data) : null;
}

export async function deleteEntry(id: string): Promise<boolean> {
  const { error } = await db().from("contexts").delete().eq("id", id);
  if (error) throw new Error(error.message);
  return true;
}

// ----- sessões -----
export async function readSessions(): Promise<SessionEntry[]> {
  const { data } = await db().from("sessions").select("*").eq("project_id", PROJECT)
    .order("updated_at", { ascending: false });
  return (data ?? []).map(toSession);
}

export async function getSession(id: string): Promise<SessionEntry | null> {
  const { data } = await db().from("sessions").select("*").eq("id", id).maybeSingle();
  return data ? toSession(data) : null;
}

export async function appendSession(input: NewSession): Promise<SessionEntry> {
  const base = `${localDateStamp()}-${slugify(input.title) || "sessao"}`;
  const { data: ex } = await db().from("sessions").select("id").like("id", `${base}%`);
  const taken = new Set((ex ?? []).map((r: { id: string }) => r.id));
  let id = base, n = 2;
  while (taken.has(id)) id = `${base}-${n++}`;
  const { data, error } = await db().from("sessions").insert({
    id, project_id: PROJECT, title: input.title, summary: input.summary,
    next_steps: input.nextSteps ?? [], decisions: input.decisions ?? [],
    files_changed: input.filesChanged ?? [], gotchas: input.gotchas ?? [],
    status: input.status ?? "open", tags: input.tags ?? [], source: input.source ?? "code",
    context_ids: input.contextIds ?? [],
  }).select().single();
  if (error) throw new Error(error.message);
  return toSession(data);
}

export async function updateSession(id: string, patch: SessionPatch): Promise<SessionEntry | null> {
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
  const { data, error } = await db().from("sessions").update(row).eq("id", id).select().maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toSession(data) : null;
}

export async function deleteSession(id: string): Promise<boolean> {
  const { error } = await db().from("sessions").delete().eq("id", id);
  if (error) throw new Error(error.message);
  return true;
}

export async function clearAll(): Promise<void> {
  await db().from("contexts").delete().eq("project_id", PROJECT);
  await db().from("sessions").delete().eq("project_id", PROJECT);
}

export const ACTIVE =
  (process.env.COFRE_STORAGE ?? "local") === "supabase" &&
  !!process.env.SUPABASE_URL &&
  !!process.env.SUPABASE_KEY;
