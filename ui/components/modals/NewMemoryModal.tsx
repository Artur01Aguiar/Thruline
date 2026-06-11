"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Modal from "../Modal";
import {
  ALL_KINDS,
  KINDS,
  SURFACES,
  type ContextKind,
  type SourceSurface,
} from "@/lib/shared";

export default function NewMemoryModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [value, setValue] = useState("");
  const [kind, setKind] = useState<ContextKind>("note");
  const [source, setSource] = useState<SourceSurface>("code");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/memories", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title, value, kind, source }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "Falha ao salvar.");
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
      title="Nova memória"
      subtitle="Salva manualmente (✍️) no cofre deste projeto."
      onClose={onClose}
    >
      <label className="block">
        Título (opcional)
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ex.: Usar RLS com service-role"
        />
      </label>
      <label className="block">
        Conteúdo
        <textarea
          rows={4}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="A decisão, descoberta, tarefa ou fato em si…"
        />
      </label>
      <div className="field-inline">
        <label>
          Tipo
          <select value={kind} onChange={(e) => setKind(e.target.value as ContextKind)}>
            {ALL_KINDS.map((k) => (
              <option key={k} value={k}>
                {KINDS[k].label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Superfície
          <select value={source} onChange={(e) => setSource(e.target.value as SourceSurface)}>
            {(Object.keys(SURFACES) as SourceSurface[]).map((s) => (
              <option key={s} value={s}>
                {SURFACES[s].label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && <div className="err">{error}</div>}

      <div className="modal-actions">
        <button className="btn ghost" onClick={onClose}>
          Cancelar
        </button>
        <button className="btn primary" onClick={save} disabled={busy || !value.trim()}>
          {busy ? "Salvando…" : "Salvar memória"}
        </button>
      </div>
    </Modal>
  );
}
