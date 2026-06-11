"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Modal from "../Modal";
import {
  type ContextEntry,
  type SessionEntry,
  type SessionStatus,
  SESSION_STATUS,
  KINDS,
} from "@/lib/shared";

const linesToArr = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
const arrToLines = (a: string[]) => a.join("\n");

export default function SaveSessionModal({
  entries,
  editing,
  onClose,
}: {
  entries: ContextEntry[];
  editing?: SessionEntry;
  onClose: () => void;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(editing?.title ?? "");
  const [summary, setSummary] = useState(editing?.summary ?? "");
  const [nextSteps, setNextSteps] = useState(arrToLines(editing?.nextSteps ?? []));
  const [decisions, setDecisions] = useState(arrToLines(editing?.decisions ?? []));
  const [filesChanged, setFilesChanged] = useState(arrToLines(editing?.filesChanged ?? []));
  const [gotchas, setGotchas] = useState(arrToLines(editing?.gotchas ?? []));
  const [status, setStatus] = useState<SessionStatus>(editing?.status ?? "open");
  const [tags, setTags] = useState((editing?.tags ?? []).join(", "));
  const [linked, setLinked] = useState<Set<string>>(new Set(editing?.contextIds ?? []));
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const candidates = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return entries
      .filter((e) => !q || [e.title, e.value].some((f) => f?.toLowerCase().includes(q)))
      .slice(0, 40);
  }, [entries, filter]);

  function toggle(id: string) {
    setLinked((prev) => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  async function save() {
    setBusy(true);
    setError(null);
    const body = {
      title,
      summary,
      nextSteps: linesToArr(nextSteps),
      decisions: linesToArr(decisions),
      filesChanged: linesToArr(filesChanged),
      gotchas: linesToArr(gotchas),
      status,
      tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
      contextIds: Array.from(linked),
    };
    try {
      const url = editing ? `/api/sessions/${editing.id}` : "/api/sessions";
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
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
      wide
      title={editing ? "Editar sessão" : "Nova sessão"}
      subtitle="O estado retomável de um trabalho: resumo + próximos passos. Próximos passos inequívocos = retomada melhor."
      onClose={onClose}
    >
      <label className="block">
        Título
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Pesquisa sobre memória cross-surface" />
      </label>
      <label className="block">
        Resumo
        <textarea rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="O que rolou nesta sessão, em poucas linhas." />
      </label>
      <div className="field-inline">
        <label className="block" style={{ flex: 1 }}>
          Próximos passos (um por linha)
          <textarea rows={3} value={nextSteps} onChange={(e) => setNextSteps(e.target.value)} placeholder={"Implementar X\nGravar demo"} />
        </label>
        <label className="block" style={{ flex: 1 }}>
          Decisões (uma por linha)
          <textarea rows={3} value={decisions} onChange={(e) => setDecisions(e.target.value)} placeholder={"Usar slug humano como id"} />
        </label>
      </div>
      <div className="field-inline">
        <label className="block" style={{ flex: 1 }}>
          Arquivos alterados (um por linha)
          <textarea rows={2} value={filesChanged} onChange={(e) => setFilesChanged(e.target.value)} placeholder={"src/tools/salvar-sessao.ts"} />
        </label>
        <label className="block" style={{ flex: 1 }}>
          Armadilhas (uma por linha)
          <textarea rows={2} value={gotchas} onChange={(e) => setGotchas(e.target.value)} placeholder={"Em stdio, nunca logar no stdout"} />
        </label>
      </div>
      <div className="field-inline">
        <label className="block" style={{ flex: 1 }}>
          Estado
          <select value={status} onChange={(e) => setStatus(e.target.value as SessionStatus)}>
            {(Object.keys(SESSION_STATUS) as SessionStatus[]).map((s) => (
              <option key={s} value={s}>{SESSION_STATUS[s].label}</option>
            ))}
          </select>
        </label>
        <label className="block" style={{ flex: 1 }}>
          Tags (separadas por vírgula)
          <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="pesquisa, arquitetura" />
        </label>
      </div>

      <div className="block">
        Vincular memórias ({linked.size})
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrar memórias…" />
        <div className="link-list">
          {candidates.map((e) => (
            <label key={e.id} className={`link-row ${linked.has(e.id) ? "on" : ""}`}>
              <input type="checkbox" checked={linked.has(e.id)} onChange={() => toggle(e.id)} />
              <span className="dot" style={{ background: KINDS[e.kind].color }} />
              <span className="ll">{e.title ?? e.value}</span>
            </label>
          ))}
          {candidates.length === 0 && <div className="cmdk-empty">Nenhuma memória.</div>}
        </div>
      </div>

      {error && <div className="err">{error}</div>}

      <div className="modal-actions">
        <button className="btn ghost" onClick={onClose}>Cancelar</button>
        <button className="btn primary" onClick={save} disabled={busy || !title.trim() || !summary.trim()}>
          {busy ? "Salvando…" : editing ? "Salvar alterações" : "Criar sessão"}
        </button>
      </div>
    </Modal>
  );
}
