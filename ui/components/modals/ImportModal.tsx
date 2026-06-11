"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Modal from "../Modal";
import { parseImport, type ImportFormat } from "@/lib/parse";
import { KINDS, SURFACES, type SourceSurface } from "@/lib/shared";

const FORMATS: { id: ImportFormat; label: string; hint: string }[] = [
  { id: "markdown", label: "Markdown / CLAUDE.md", hint: "headings e bullets viram memórias" },
  { id: "chat", label: "Transcript de chat", hint: "cada turno vira uma memória" },
  { id: "json", label: "JSON de outro cofre", hint: "export {entries:[…]}" },
];

const PLACEHOLDER: Record<ImportFormat, string> = {
  markdown:
    "Cole aqui um CLAUDE.md ou notas em markdown…\n\n## Stack\n- Next.js + TypeScript\n- Supabase pra storage\n\n## Decisões\n- Foco no gap cross-surface, não em fosso",
  chat:
    "Cole o transcript de um chat…\n\nVocê: decidimos usar RLS com service-role\nClaude: boa — assim a anon key não escreve direto",
  json: '{ "entries": [ { "title": "…", "value": "…", "kind": "fact" } ] }',
};

export default function ImportModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [format, setFormat] = useState<ImportFormat>("markdown");
  const [source, setSource] = useState<SourceSurface>("code");
  const [session, setSession] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo(() => {
    try {
      return parseImport(text, format);
    } catch {
      return [];
    }
  }, [text, format]);

  async function doImport() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, format, source, session }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "Falha ao importar.");
      }
      router.refresh();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      wide
      title="Importar memórias"
      subtitle="Traga pro cofre o que já existe — CLAUDE.md, um chat antigo, ou um export. Tudo entra marcado como 📥 importada."
      onClose={onClose}
    >
      <div className="field-row">
        {FORMATS.map((f) => (
          <button
            key={f.id}
            className={`seg ${format === f.id ? "on" : ""}`}
            onClick={() => setFormat(f.id)}
          >
            <strong>{f.label}</strong>
            <span>{f.hint}</span>
          </button>
        ))}
      </div>

      <div className="field-inline">
        <label>
          De onde veio
          <select value={source} onChange={(e) => setSource(e.target.value as SourceSurface)}>
            {(Object.keys(SURFACES) as SourceSurface[]).map((s) => (
              <option key={s} value={s}>
                {SURFACES[s].label}
              </option>
            ))}
          </select>
        </label>
        <label style={{ flex: 1 }}>
          Rótulo da origem (opcional)
          <input
            value={session}
            onChange={(e) => setSession(e.target.value)}
            placeholder={`import · ${format}`}
          />
        </label>
      </div>

      <textarea
        className="paste"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={PLACEHOLDER[format]}
        rows={9}
      />

      {preview.length > 0 && (
        <div className="preview">
          <div className="preview-head">
            Pré-visualização · <strong>{preview.length}</strong> memória(s)
          </div>
          <div className="preview-list">
            {preview.slice(0, 6).map((p, i) => (
              <div className="preview-item" key={i}>
                <span
                  className="dot"
                  style={{ background: KINDS[p.kind].color }}
                />
                <span className="pt">{p.title ?? p.value.slice(0, 60)}</span>
                <span className="pk">{KINDS[p.kind].label}</span>
              </div>
            ))}
            {preview.length > 6 && (
              <div className="preview-more">+{preview.length - 6} mais…</div>
            )}
          </div>
        </div>
      )}

      {error && <div className="err">{error}</div>}

      <div className="modal-actions">
        <button className="btn ghost" onClick={onClose}>
          Cancelar
        </button>
        <button
          className="btn primary"
          onClick={doImport}
          disabled={busy || preview.length === 0}
        >
          {busy
            ? "Importando…"
            : `Importar ${preview.length || ""} memória(s)`}
        </button>
      </div>
    </Modal>
  );
}
