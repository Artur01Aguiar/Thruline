"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  type SessionEntry,
  type ContextEntry,
  type SessionStatus,
  SESSION_STATUS,
  SURFACES,
  KINDS,
  relativeTime,
} from "@/lib/shared";

function buildPackage(s: SessionEntry, linked: ContextEntry[]): string {
  const L: string[] = [
    `# Retomando: ${s.title}`,
    ``,
    `> Cole no início de uma sessão do Claude (Code, Cowork ou Chat) pra continuar de onde parou — sem re-explicar nada.`,
    ``,
    `## Resumo`,
    s.summary,
    ``,
    `## Próximos passos`,
    ...(s.nextSteps.length ? s.nextSteps.map((n) => `- ${n}`) : ["- (nenhum)"]),
  ];
  if (s.decisions.length) L.push(``, `## Decisões`, ...s.decisions.map((d) => `- ${d}`));
  if (s.filesChanged.length) L.push(``, `## Arquivos`, ...s.filesChanged.map((f) => `- ${f}`));
  if (s.gotchas.length) L.push(``, `## Armadilhas`, ...s.gotchas.map((g) => `- ${g}`));
  if (linked.length) {
    L.push(``, `## Memórias vinculadas`);
    for (const e of linked) L.push(`- [${KINDS[e.kind].label}] ${e.title ?? e.value}: ${e.value}`);
  }
  return L.join("\n");
}

export default function SessionDetail({
  session,
  linked,
  onPickEntry,
  onEdit,
  onClose,
}: {
  session: SessionEntry;
  linked: ContextEntry[];
  onPickEntry: (id: string) => void;
  onEdit: () => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const st = SESSION_STATUS[session.status] ?? SESSION_STATUS.open;
  const surf = SURFACES[session.source] ?? SURFACES.code;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(buildPackage(session, linked));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function setStatus(status: SessionStatus) {
    setBusy(true);
    try {
      const res = await fetch(`/api/sessions/${session.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Excluir esta sessão?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/sessions/${session.id}`, { method: "DELETE" });
      if (res.ok) {
        onClose();
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  const bullets = (arr: string[], title: string) =>
    arr.length > 0 ? (
      <div className="sd-group">
        <div className="h">{title}</div>
        <ul className="sd-list">
          {arr.map((x, i) => <li key={i}>{x}</li>)}
        </ul>
      </div>
    ) : null;

  return (
    <>
      <div className="drawer-bg" onClick={onClose} />
      <aside className="drawer wide">
        <button className="close" onClick={onClose} aria-label="Fechar">✕</button>

        <span className="src-badge" style={{ color: st.color, borderColor: `${st.color}55` }}>
          <span className="dot" style={{ background: st.color }} />
          {st.label}
        </span>
        <h3>{session.title}</h3>
        <div className="meta-line">
          sessão · {surf.label} · atualizada {relativeTime(session.updatedAt)} · {session.id}
        </div>

        <div className="drawer-actions">
          <button className="btn sm primary" onClick={copy}>
            {copied ? "✓ Copiado!" : "Copiar pacote de retomada"}
          </button>
          <button className="btn sm" onClick={onEdit} disabled={busy}>Editar</button>
          <button className="btn sm danger" onClick={remove} disabled={busy}>Excluir</button>
        </div>

        <div className="sd-status-row">
          {(Object.keys(SESSION_STATUS) as SessionStatus[]).map((s) => (
            <button
              key={s}
              className={`sd-chip ${session.status === s ? "on" : ""}`}
              onClick={() => setStatus(s)}
              disabled={busy}
              style={session.status === s ? { borderColor: SESSION_STATUS[s].color, color: SESSION_STATUS[s].color } : undefined}
            >
              {SESSION_STATUS[s].label}
            </button>
          ))}
        </div>

        <div className="body">{session.summary}</div>

        {bullets(session.nextSteps, "↳ Próximos passos")}
        {bullets(session.decisions, "Decisões")}
        {bullets(session.filesChanged, "Arquivos alterados")}
        {bullets(session.gotchas, "Armadilhas")}

        {linked.length > 0 && (
          <div className="rel-group">
            <div className="h">Memórias vinculadas</div>
            {linked.map((e) => {
              const m = SURFACES[e.source ?? "code"];
              return (
                <div
                  className="rel"
                  key={e.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onPickEntry(e.id)}
                  onKeyDown={(ev) => {
                    if (ev.key === "Enter" || ev.key === " ") {
                      ev.preventDefault();
                      onPickEntry(e.id);
                    }
                  }}
                >
                  <span className="bar" style={{ background: m.color }} />
                  <div>
                    <div className="rt">{e.title ?? e.value}</div>
                    <div className="rs">{m.label} · {KINDS[e.kind].label}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </aside>
    </>
  );
}
