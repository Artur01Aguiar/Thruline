"use client";

import { useEffect, useMemo, useState } from "react";
import { type ContextEntry, type SessionEntry } from "@/lib/shared";
import Sidebar, { type View, type Filters } from "./Sidebar";
import Board from "./Board";
import Timeline from "./Timeline";
import Drawer from "./Drawer";
import SessionsList from "./SessionsList";
import SessionDetail from "./SessionDetail";
import GraphView from "./GraphView";
import LiveBrain from "./LiveBrain";
import CommandPalette, { type Command } from "./CommandPalette";
import ImportModal from "./modals/ImportModal";
import NewMemoryModal from "./modals/NewMemoryModal";
import HandoffModal from "./modals/HandoffModal";
import GuideModal from "./modals/GuideModal";
import SaveSessionModal from "./modals/SaveSessionModal";
import GuardianModal from "./modals/GuardianModal";

type ModalKind = "new" | "import" | "handoff" | "guide" | "session" | "guardian" | null;

export default function Workspace({
  entries,
  sessions,
}: {
  entries: ContextEntry[];
  sessions: SessionEntry[];
}) {
  const [view, setView] = useState<View>("sessions");
  const [filters, setFilters] = useState<Filters>({ surface: null, kind: null, capture: null });
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [editingSession, setEditingSession] = useState<SessionEntry | null>(null);
  const [modal, setModal] = useState<ModalKind>(null);
  const [cmdOpen, setCmdOpen] = useState(false);

  const byId = useMemo(() => Object.fromEntries(entries.map((e) => [e.id, e])), [entries]);
  const sById = useMemo(() => Object.fromEntries(sessions.map((s) => [s.id, s])), [sessions]);
  const filtering = !!(filters.surface || filters.kind || filters.capture || query.trim());

  const isMatch = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (e: ContextEntry) => {
      if (filters.surface && (e.source ?? "code") !== filters.surface) return false;
      if (filters.kind && e.kind !== filters.kind) return false;
      if (filters.capture && e.capture !== filters.capture) return false;
      if (q && ![e.title, e.value, e.key, e.session].some((f) => f?.toLowerCase().includes(q))) return false;
      return true;
    };
  }, [filters, query]);

  const stats = useMemo(() => {
    const links = entries.reduce((n, e) => n + (e.refs?.length ?? 0), 0);
    const cross = entries.filter((e) => (e.refs ?? []).some((r) => byId[r] && byId[r].source !== e.source)).length;
    return { links, cross };
  }, [entries, byId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const commands: Command[] = useMemo(
    () => [
      { id: "guardian", label: "Guardião — auditar cofre", hint: "tensões cross-surface", run: () => setModal("guardian") },
      { id: "new-session", label: "Nova sessão", hint: "retomável", run: () => { setEditingSession(null); setModal("session"); } },
      { id: "new", label: "Nova memória", hint: "criar", run: () => setModal("new") },
      { id: "import", label: "Importar memórias", hint: "CLAUDE.md, chat, JSON", run: () => setModal("import") },
      { id: "handoff", label: "Handoff cross-surface", hint: "gerar pacote", run: () => setModal("handoff") },
      { id: "guide", label: "O que é uma memória?", hint: "ajuda", run: () => setModal("guide") },
      { id: "v-sessions", label: "Ir para Sessões", hint: "view", run: () => setView("sessions") },
      { id: "v-board", label: "Ir para o Quadro", hint: "view", run: () => setView("board") },
      { id: "v-timeline", label: "Ir para a Linha do tempo", hint: "view", run: () => setView("timeline") },
      { id: "clear", label: "Limpar filtros", hint: "reset", run: () => { setFilters({ surface: null, kind: null, capture: null }); setQuery(""); } },
    ],
    [],
  );

  const selected = selectedId ? byId[selectedId] : null;
  const selectedSession = selectedSessionId ? sById[selectedSessionId] : null;
  const visible = entries.filter(isMatch);

  const titles: Record<View, string> = { sessions: "Sessões", graph: "Mapa", board: "Quadro", timeline: "Linha do tempo" };
  const subs: Record<View, string> = {
    sessions: "trabalhos retomáveis · continue de onde parou em qualquer superfície",
    graph: "o cérebro do projeto · sessões e memórias conectadas",
    board: "memórias por superfície · conexões entre o que se referencia",
    timeline: "tudo em ordem cronológica",
  };

  return (
    <div className="app">
      <LiveBrain />
      <Sidebar entries={entries} view={view} setView={setView} filters={filters} setFilters={setFilters} onAction={(a) => setModal(a)} />

      <div className="main">
        <header className="main-header">
          <div className="view-title">{titles[view]}</div>
          <span className="view-sub">{subs[view]}</span>
          <button className="header-search as-button" onClick={() => setCmdOpen(true)} aria-label="Abrir busca">
            <span className="ic">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
            </span>
            <span className="hs-ph">Buscar ou executar…</span>
            <kbd>⌘K</kbd>
          </button>
          <button className="gd-trigger" onClick={() => setModal("guardian")} title="Auditoria cross-surface">
            🛡️ Guardião
          </button>
          <div className="header-stats">
            {view === "sessions" ? (
              <span className="hs"><b>{sessions.length}</b> sessões</span>
            ) : (
              <>
                <span className="hs"><b>{stats.links}</b> conexões</span>
                <span className="hs"><b>{stats.cross}</b> cross-surface</span>
              </>
            )}
          </div>
        </header>

        <div className="content">
          {view === "sessions" ? (
            <SessionsList
              sessions={sessions}
              onSelect={setSelectedSessionId}
              onNew={() => { setEditingSession(null); setModal("session"); }}
            />
          ) : entries.length === 0 ? (
            <div className="empty">
              <h4>O cofre está vazio</h4>
              <p>Importe o que já existe (um CLAUDE.md, um chat antigo) ou salve a primeira memória manualmente.</p>
              <button className="btn primary" onClick={() => setModal("import")}>Importar memórias</button>
            </div>
          ) : view === "graph" ? (
            <GraphView entries={entries} sessions={sessions} onSelectEntry={setSelectedId} onSelectSession={setSelectedSessionId} />
          ) : view === "board" ? (
            <Board entries={entries} byId={byId} isMatch={isMatch} filtering={filtering} selectedId={selectedId} onSelect={setSelectedId} />
          ) : (
            <Timeline entries={visible} byId={byId} onSelect={setSelectedId} />
          )}
        </div>
      </div>

      {selected && (
        <Drawer
          entry={selected}
          entries={entries}
          refsOf={(selected.refs ?? []).map((r) => byId[r]).filter(Boolean) as ContextEntry[]}
          referencedBy={entries.filter((x) => x.refs?.includes(selected.id))}
          onPick={setSelectedId}
          onClose={() => setSelectedId(null)}
        />
      )}

      {selectedSession && (
        <SessionDetail
          session={selectedSession}
          linked={selectedSession.contextIds.map((id) => byId[id]).filter(Boolean) as ContextEntry[]}
          onPickEntry={(id) => { setSelectedSessionId(null); setSelectedId(id); }}
          onEdit={() => { setEditingSession(selectedSession); setSelectedSessionId(null); setModal("session"); }}
          onClose={() => setSelectedSessionId(null)}
        />
      )}

      {cmdOpen && (
        <CommandPalette commands={commands} entries={entries} onSelectMemory={setSelectedId} onClose={() => setCmdOpen(false)} />
      )}

      {modal === "import" && <ImportModal onClose={() => setModal(null)} />}
      {modal === "new" && <NewMemoryModal onClose={() => setModal(null)} />}
      {modal === "handoff" && <HandoffModal entries={entries} onClose={() => setModal(null)} />}
      {modal === "guide" && <GuideModal onClose={() => setModal(null)} />}
      {modal === "guardian" && <GuardianModal onClose={() => setModal(null)} />}
      {modal === "session" && (
        <SaveSessionModal
          entries={entries}
          editing={editingSession ?? undefined}
          onClose={() => { setModal(null); setEditingSession(null); }}
        />
      )}
    </div>
  );
}
