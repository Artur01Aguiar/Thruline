"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { type ContextEntry, KINDS, SURFACES } from "@/lib/shared";

export interface Command {
  id: string;
  label: string;
  hint?: string;
  run: () => void;
}

type Row =
  | { type: "cmd"; cmd: Command }
  | { type: "mem"; entry: ContextEntry };

export default function CommandPalette({
  commands,
  entries,
  onSelectMemory,
  onClose,
}: {
  commands: Command[];
  entries: ContextEntry[];
  onSelectMemory: (id: string) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => inputRef.current?.focus(), []);

  const ql = q.trim().toLowerCase();
  const cmds = useMemo(
    () => commands.filter((c) => !ql || c.label.toLowerCase().includes(ql)),
    [commands, ql],
  );
  const mems = useMemo(() => {
    if (!ql) return [];
    return entries
      .filter((e) =>
        [e.title, e.value, e.session].some((f) => f?.toLowerCase().includes(ql)),
      )
      .slice(0, 6);
  }, [entries, ql]);

  const rows: Row[] = useMemo(
    () => [
      ...cmds.map((cmd) => ({ type: "cmd" as const, cmd })),
      ...mems.map((entry) => ({ type: "mem" as const, entry })),
    ],
    [cmds, mems],
  );

  useEffect(() => setActive(0), [q]);

  const run = (row: Row) => {
    if (row.type === "cmd") row.cmd.run();
    else onSelectMemory(row.entry.id);
    onClose();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, rows.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (rows[active]) run(rows[active]);
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-i="${active}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [active]);

  let idx = -1;
  return (
    <>
      <div className="cmdk-bg" onClick={onClose} />
      <div className="cmdk" role="dialog" aria-modal="true">
        <div className="cmdk-input">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            placeholder="Buscar memórias ou executar uma ação…"
          />
          <kbd>esc</kbd>
        </div>

        <div className="cmdk-list" ref={listRef}>
          {cmds.length > 0 && <div className="cmdk-group">Ações</div>}
          {cmds.map((cmd) => {
            idx++;
            const i = idx;
            return (
              <div
                key={cmd.id}
                data-i={i}
                className={`cmdk-row ${active === i ? "on" : ""}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => run({ type: "cmd", cmd })}
              >
                <span className="cr-label">{cmd.label}</span>
                {cmd.hint && <span className="cr-hint">{cmd.hint}</span>}
              </div>
            );
          })}

          {mems.length > 0 && <div className="cmdk-group">Memórias</div>}
          {mems.map((entry) => {
            idx++;
            const i = idx;
            const meta = SURFACES[entry.source ?? "code"];
            return (
              <div
                key={entry.id}
                data-i={i}
                className={`cmdk-row ${active === i ? "on" : ""}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => run({ type: "mem", entry })}
              >
                <span className="dot" style={{ background: KINDS[entry.kind].color }} />
                <span className="cr-label">{entry.title ?? entry.value}</span>
                <span className="cr-hint" style={{ color: meta.color }}>{meta.label}</span>
              </div>
            );
          })}

          {rows.length === 0 && <div className="cmdk-empty">Nada encontrado.</div>}
        </div>
      </div>
    </>
  );
}
