"use client";

import { useMemo, useState } from "react";
import Modal from "../Modal";
import {
  ALL_KINDS,
  KINDS,
  SURFACES,
  type ContextEntry,
  type SourceSurface,
} from "@/lib/shared";

export default function HandoffModal({
  entries,
  onClose,
}: {
  entries: ContextEntry[];
  onClose: () => void;
}) {
  const [target, setTarget] = useState<SourceSurface>("cowork");
  const [scope, setScope] = useState<string>("__all__");
  const [copied, setCopied] = useState(false);

  const sessions = useMemo(
    () => Array.from(new Set(entries.map((e) => e.session).filter(Boolean))) as string[],
    [entries],
  );

  const selected = useMemo(
    () =>
      scope === "__all__"
        ? entries
        : entries.filter((e) => e.session === scope),
    [entries, scope],
  );

  const pkg = useMemo(() => {
    const tgt = SURFACES[target].label;
    const lines: string[] = [
      `# Contexto do projeto "cofre-do-claude" → continuar no ${tgt}`,
      "",
      `> Pacote gerado pelo cofre (cérebro compartilhado). Cole no início da sua sessão no ${tgt} pra retomar com todo o contexto — sem re-explicar nada.`,
      "",
    ];
    for (const k of ALL_KINDS) {
      const group = selected.filter((e) => e.kind === k);
      if (group.length === 0) continue;
      lines.push(`## ${capitalize(KINDS[k].label)}`);
      for (const e of group) {
        const origin = e.source ? ` _(${SURFACES[e.source].label})_` : "";
        lines.push(`- **${e.title ?? short(e.value)}** — ${e.value}${origin}`);
      }
      lines.push("");
    }
    return lines.join("\n").trim();
  }, [selected, target]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(pkg);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Modal
      wide
      title="Handoff cross-surface"
      subtitle="Leve o contexto pra outra superfície do Claude. Enquanto o cofre remoto não está plugado, este pacote é a ponte: copie e cole."
      onClose={onClose}
    >
      <div className="field-inline">
        <label>
          Continuar no
          <select value={target} onChange={(e) => setTarget(e.target.value as SourceSurface)}>
            {(Object.keys(SURFACES) as SourceSurface[]).map((s) => (
              <option key={s} value={s}>
                {SURFACES[s].label}
              </option>
            ))}
          </select>
        </label>
        <label style={{ flex: 1 }}>
          Escopo
          <select value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="__all__">Tudo do projeto ({entries.length})</option>
            {sessions.map((s) => (
              <option key={s} value={s}>
                {s} ({entries.filter((e) => e.session === s).length})
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="handoff-meta">
        {selected.length} memória(s) no pacote
      </div>

      <pre className="handoff-pkg">{pkg}</pre>

      <div className="modal-actions">
        <button className="btn ghost" onClick={onClose}>
          Fechar
        </button>
        <button className="btn primary" onClick={copy}>
          {copied ? "✓ Copiado!" : "Copiar pacote"}
        </button>
      </div>
    </Modal>
  );
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function short(s: string, n = 50) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
