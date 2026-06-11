"use client";

import {
  type SessionEntry,
  SESSION_STATUS,
  SURFACES,
  relativeTime,
} from "@/lib/shared";

export default function SessionsList({
  sessions,
  onSelect,
  onNew,
}: {
  sessions: SessionEntry[];
  onSelect: (id: string) => void;
  onNew: () => void;
}) {
  if (sessions.length === 0) {
    return (
      <div className="empty">
        <h4>Nenhuma sessão ainda</h4>
        <p>
          Uma sessão guarda o estado de um trabalho — resumo, decisões e
          próximos passos — pra você (ou o Claude em outra superfície) retomar
          de onde parou só dizendo “continua aquela ideia X”.
        </p>
        <button className="btn primary" onClick={onNew}>
          + Nova sessão
        </button>
      </div>
    );
  }

  return (
    <div className="sessions-grid">
      {sessions.map((s) => {
        const st = SESSION_STATUS[s.status] ?? SESSION_STATUS.open;
        const surf = SURFACES[s.source] ?? SURFACES.code;
        return (
          <article
            key={s.id}
            className="session-card"
            role="button"
            tabIndex={0}
            aria-label={`Abrir sessão: ${s.title}`}
            onClick={() => onSelect(s.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(s.id);
              }
            }}
            style={{ "--accent": surf.color } as React.CSSProperties}
          >
            <div className="sc-top">
              <span className="sc-status" style={{ color: st.color }}>
                <span className="sc-dot" style={{ background: st.color }} />
                {st.label}
              </span>
              <span className="sc-time">{relativeTime(s.updatedAt)}</span>
            </div>

            <h3 className="sc-title">{s.title}</h3>
            <p className="sc-summary">{s.summary}</p>

            {s.nextSteps.length > 0 && (
              <ul className="sc-steps">
                {s.nextSteps.slice(0, 2).map((n, i) => (
                  <li key={i}>
                    <span className="arc">↳</span>
                    {n}
                  </li>
                ))}
                {s.nextSteps.length > 2 && (
                  <li className="more">+{s.nextSteps.length - 2} próximos passos</li>
                )}
              </ul>
            )}

            <div className="sc-foot">
              <span className="sc-src">
                <span className="dot" style={{ background: surf.color }} />
                {surf.label}
              </span>
              {s.contextIds.length > 0 && (
                <span className="sc-mem">{s.contextIds.length} memórias</span>
              )}
              <span className="sc-resume">Retomar →</span>
            </div>
          </article>
        );
      })}
    </div>
  );
}
