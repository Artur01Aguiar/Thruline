"use client";

import {
  type ContextEntry,
  type SourceSurface,
  type ContextKind,
  type CaptureMode,
  SURFACES,
  KINDS,
  CAPTURE,
  ALL_KINDS,
} from "@/lib/shared";
import ThemeToggle from "./ThemeToggle";
import { useRouter } from "next/navigation";

export type View = "sessions" | "graph" | "board" | "timeline";

export interface Filters {
  surface: SourceSurface | null;
  kind: ContextKind | null;
  capture: CaptureMode | null;
}

function count<T>(entries: ContextEntry[], pick: (e: ContextEntry) => T, val: T) {
  return entries.filter((e) => pick(e) === val).length;
}

export default function Sidebar({
  entries,
  view,
  setView,
  filters,
  setFilters,
  onAction,
}: {
  entries: ContextEntry[];
  view: View;
  setView: (v: View) => void;
  filters: Filters;
  setFilters: (f: Filters) => void;
  onAction: (a: "new" | "import" | "handoff" | "guide") => void;
}) {
  const router = useRouter();
  const toggle = <K extends keyof Filters>(key: K, val: Filters[K]) =>
    setFilters({ ...filters, [key]: filters[key] === val ? null : val });

  async function clearDemo() {
    if (!confirm("Limpar TODAS as memórias e sessões deste cofre? (use pra começar do zero com dados reais)")) return;
    await fetch("/api/demo", { method: "DELETE" });
    router.refresh();
  }

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="mark">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <rect x="3" y="3" width="18" height="18" rx="5" stroke="#9aa3ff" strokeWidth="1.6" />
            <circle cx="12" cy="12" r="3.2" stroke="#9aa3ff" strokeWidth="1.6" />
            <path d="M12 3v3M12 18v3M3 12h3M18 12h3" stroke="#9aa3ff" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </div>
        <div>
          <div className="name">Cofre</div>
          <div className="proj">cofre-do-claude</div>
        </div>
      </div>

      <nav className="nav">
        <button className={`nav-item ${view === "sessions" ? "on" : ""}`} onClick={() => setView("sessions")}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h16M4 12h16M4 17h10" strokeLinecap="round"/><circle cx="19" cy="17" r="2.4"/></svg>
          Sessões
        </button>
        <button className={`nav-item ${view === "graph" ? "on" : ""}`} onClick={() => setView("graph")}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="6" cy="6" r="2.4"/><circle cx="18" cy="7" r="2.4"/><circle cx="12" cy="17" r="2.4"/><path d="M7.7 7.3 10.5 15M16.3 8.7 13.2 15.5M8 6.4h8" strokeLinecap="round"/></svg>
          Mapa
        </button>
        <button className={`nav-item ${view === "board" ? "on" : ""}`} onClick={() => setView("board")}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="6" height="18" rx="1.5"/><rect x="9.5" y="3" width="6" height="18" rx="1.5"/><rect x="16" y="3" width="5" height="18" rx="1.5"/></svg>
          Quadro
        </button>
        <button className={`nav-item ${view === "timeline" ? "on" : ""}`} onClick={() => setView("timeline")}>
          <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M5 4v16" strokeLinecap="round"/><circle cx="5" cy="8" r="1.6" fill="currentColor"/><circle cx="5" cy="15" r="1.6" fill="currentColor"/><path d="M10 8h9M10 15h9" strokeLinecap="round"/></svg>
          Linha do tempo
        </button>
      </nav>

      <div className="side-group">
        <div className="side-label">Superfície</div>
        {(Object.keys(SURFACES) as SourceSurface[]).map((s) => (
          <button
            key={s}
            className={`side-item ${filters.surface === s ? "on" : ""}`}
            onClick={() => toggle("surface", s)}
          >
            <span className="dot" style={{ background: SURFACES[s].color }} />
            <span className="lbl">{SURFACES[s].label}</span>
            <span className="n">{count(entries, (e) => e.source ?? "code", s)}</span>
          </button>
        ))}
      </div>

      <div className="side-group">
        <div className="side-label">Tipo</div>
        {ALL_KINDS.map((k) => (
          <button
            key={k}
            className={`side-item ${filters.kind === k ? "on" : ""}`}
            onClick={() => toggle("kind", k)}
          >
            <span className="dot" style={{ background: KINDS[k].color }} />
            <span className="lbl">{KINDS[k].label}</span>
            <span className="n">{count(entries, (e) => e.kind, k)}</span>
          </button>
        ))}
      </div>

      <div className="side-group">
        <div className="side-label">Captura</div>
        {(Object.keys(CAPTURE) as CaptureMode[]).map((c) => (
          <button
            key={c}
            className={`side-item ${filters.capture === c ? "on" : ""}`}
            onClick={() => toggle("capture", c)}
            title={CAPTURE[c].hint}
          >
            <span className="g" style={{ width: 14, textAlign: "center", color: "var(--ink-faint)" }}>
              {CAPTURE[c].glyph}
            </span>
            <span className="lbl">{CAPTURE[c].label}</span>
            <span className="n">{count(entries, (e) => e.capture, c)}</span>
          </button>
        ))}
      </div>

      <div className="side-actions">
        <button className="btn primary sm full" onClick={() => onAction("new")}>
          + Nova memória
        </button>
        <button className="btn sm full" onClick={() => onAction("import")}>
          Importar
        </button>
        <button className="btn sm full" onClick={() => onAction("handoff")}>
          Handoff cross-surface
        </button>
      </div>

      <div className="spacer" />

      <div className="side-foot">
        <ThemeToggle />
        <button className="ghost-link" onClick={() => onAction("guide")}>
          O que é uma memória?
        </button>
        <button className="ghost-link" onClick={clearDemo}>
          Limpar exemplos
        </button>
        <span className="sync">
          <span className="live" />
          {entries.length} memórias · nuvem
        </span>
      </div>
    </aside>
  );
}
