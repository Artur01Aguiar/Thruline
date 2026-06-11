"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  type ContextEntry,
  type ContextKind,
  SURFACES,
  KINDS,
  CAPTURE,
  ALL_KINDS,
  relativeTime,
} from "@/lib/shared";

function fmt(iso: string) {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)} · ${iso.slice(11, 16)}`;
}

type Mode = "view" | "edit" | "connect";

export default function Drawer({
  entry,
  entries,
  refsOf,
  referencedBy,
  onPick,
  onClose,
}: {
  entry: ContextEntry;
  entries: ContextEntry[];
  refsOf: ContextEntry[];
  referencedBy: ContextEntry[];
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("view");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && (mode === "view" ? onClose() : setMode("view"));
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, mode]);

  useEffect(() => setMode("view"), [entry.id]);

  async function patch(body: Record<string, unknown>) {
    setBusy(true);
    try {
      await fetch(`/api/memories/${entry.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Excluir esta memória? As conexões pra ela também somem.")) return;
    setBusy(true);
    await fetch(`/api/memories/${entry.id}`, { method: "DELETE" });
    router.refresh();
    onClose();
  }

  const addRef = (targetId: string) =>
    patch({ refs: [...(entry.refs ?? []), targetId] }).then(() => setMode("view"));
  const removeRef = (targetId: string) =>
    patch({ refs: (entry.refs ?? []).filter((r) => r !== targetId) });

  const meta = SURFACES[entry.source ?? "code"];

  return (
    <>
      <div className="drawer-bg" onClick={onClose} />
      <aside className="drawer">
        <button className="close" onClick={onClose} aria-label="Fechar">✕</button>

        <span className="src-badge" style={{ color: meta.color, borderColor: `${meta.color}55` }}>
          <span className="dot" style={{ background: meta.color }} />
          {meta.label}
          {entry.session ? ` · ${entry.session}` : ""}
        </span>

        {mode === "edit" ? (
          <EditForm entry={entry} busy={busy} onCancel={() => setMode("view")} onSave={(b) => patch(b).then(() => setMode("view"))} />
        ) : (
          <>
            <h3>{entry.title ?? entry.value}</h3>
            <div className="meta-line">
              {CAPTURE[entry.capture].label} · {KINDS[entry.kind].label} · {relativeTime(entry.createdAt)} · {fmt(entry.createdAt)} · #{entry.id.slice(0, 8)}
            </div>

            <div className="drawer-actions">
              <button className="btn sm" onClick={() => setMode("edit")} disabled={busy}>Editar</button>
              <button className="btn sm" onClick={() => setMode("connect")} disabled={busy}>+ Conectar</button>
              <button className="btn sm danger" onClick={remove} disabled={busy}>Excluir</button>
            </div>

            <div className="body">{entry.value}</div>

            {mode === "connect" && (
              <ConnectPicker
                entries={entries}
                exclude={new Set([entry.id, ...(entry.refs ?? [])])}
                onPick={addRef}
                onCancel={() => setMode("view")}
              />
            )}

            {refsOf.length > 0 && (
              <div className="rel-group">
                <div className="h">↳ Continua de / referencia</div>
                {refsOf.map((r) => (
                  <RelRow key={r.id} entry={r} onPick={onPick} onRemove={() => removeRef(r.id)} />
                ))}
              </div>
            )}
            {referencedBy.length > 0 && (
              <div className="rel-group">
                <div className="h">↱ Referenciado por</div>
                {referencedBy.map((r) => (
                  <RelRow key={r.id} entry={r} onPick={onPick} />
                ))}
              </div>
            )}
          </>
        )}
      </aside>
    </>
  );
}

function EditForm({
  entry,
  busy,
  onSave,
  onCancel,
}: {
  entry: ContextEntry;
  busy: boolean;
  onSave: (b: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(entry.title ?? "");
  const [value, setValue] = useState(entry.value);
  const [kind, setKind] = useState<ContextKind>(entry.kind);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 13, marginTop: 6 }}>
      <label className="block">Título<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="block">Conteúdo<textarea rows={5} value={value} onChange={(e) => setValue(e.target.value)} /></label>
      <label className="block" style={{ maxWidth: 180 }}>Tipo
        <select value={kind} onChange={(e) => setKind(e.target.value as ContextKind)}>
          {ALL_KINDS.map((k) => <option key={k} value={k}>{KINDS[k].label}</option>)}
        </select>
      </label>
      <div className="modal-actions">
        <button className="btn ghost sm" onClick={onCancel}>Cancelar</button>
        <button className="btn primary sm" onClick={() => onSave({ title, value, kind })} disabled={busy || !value.trim()}>Salvar</button>
      </div>
    </div>
  );
}

function ConnectPicker({
  entries,
  exclude,
  onPick,
  onCancel,
}: {
  entries: ContextEntry[];
  exclude: Set<string>;
  onPick: (id: string) => void;
  onCancel: () => void;
}) {
  const [q, setQ] = useState("");
  const candidates = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return entries
      .filter((e) => !exclude.has(e.id))
      .filter((e) => !ql || [e.title, e.value].some((f) => f?.toLowerCase().includes(ql)))
      .slice(0, 8);
  }, [entries, exclude, q]);

  return (
    <div className="connect">
      <div className="connect-head">
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Conectar a outra memória…" />
        <button className="btn ghost sm" onClick={onCancel}>✕</button>
      </div>
      <div className="connect-list">
        {candidates.map((e) => {
          const meta = SURFACES[e.source ?? "code"];
          return (
            <div className="connect-row" key={e.id} onClick={() => onPick(e.id)}>
              <span className="dot" style={{ background: meta.color }} />
              <span className="cl">{e.title ?? e.value}</span>
              <span className="cs">{meta.label}</span>
            </div>
          );
        })}
        {candidates.length === 0 && <div className="cmdk-empty">Nenhuma candidata.</div>}
      </div>
    </div>
  );
}

function RelRow({
  entry,
  onPick,
  onRemove,
}: {
  entry: ContextEntry;
  onPick: (id: string) => void;
  onRemove?: () => void;
}) {
  const meta = SURFACES[entry.source ?? "code"];
  return (
    <div className="rel">
      <span className="bar" style={{ background: meta.color }} />
      <div style={{ flex: 1 }} onClick={() => onPick(entry.id)}>
        <div className="rt">{entry.title ?? entry.value}</div>
        <div className="rs">{meta.label} · {KINDS[entry.kind].label}</div>
      </div>
      {onRemove && (
        <button className="rel-x" onClick={onRemove} title="Desconectar">✕</button>
      )}
    </div>
  );
}
