"use client";

import { useMemo, useRef, useState, useLayoutEffect } from "react";
import { type ContextEntry, type SourceSurface, SURFACES, KINDS, CAPTURE, relativeTime } from "@/lib/shared";

const ORDER: SourceSurface[] = ["chat", "cowork", "code"];

interface Pos { left: number; right: number; cx: number; cy: number }

function pathD(a: Pos, b: Pos) {
  const ltr = b.cx > a.cx;
  const ax = ltr ? a.right : a.left;
  const bx = ltr ? b.left : b.right;
  const mx = (ax + bx) / 2;
  return `M${ax},${a.cy} C${mx},${a.cy} ${mx},${b.cy} ${bx},${b.cy}`;
}

export default function Board({
  entries,
  byId,
  isMatch,
  filtering,
  selectedId,
  onSelect,
}: {
  entries: ContextEntry[];
  byId: Record<string, ContextEntry>;
  isMatch: (e: ContextEntry) => boolean;
  filtering: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [pos, setPos] = useState<Record<string, Pos>>({});

  const links = useMemo(() => {
    const ids = new Set(entries.map((e) => e.id));
    const arr: { from: string; to: string; color: string }[] = [];
    for (const e of entries)
      for (const r of e.refs ?? [])
        if (ids.has(r)) arr.push({ from: r, to: e.id, color: SURFACES[e.source ?? "code"].color });
    return arr;
  }, [entries]);

  useLayoutEffect(() => {
    const measure = () => {
      const board = boardRef.current;
      if (!board) return;
      const br = board.getBoundingClientRect();
      const next: Record<string, Pos> = {};
      cardRefs.current.forEach((el, id) => {
        const r = el.getBoundingClientRect();
        next[id] = { left: r.left - br.left, right: r.right - br.left, cx: r.left - br.left + r.width / 2, cy: r.top - br.top + r.height / 2 };
      });
      setPos(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (boardRef.current) ro.observe(boardRef.current);
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
  }, [entries]);

  const focus = hoverId ?? selectedId;
  const connected = useMemo(() => {
    if (!focus) return null;
    const s = new Set<string>([focus]);
    for (const l of links) { if (l.to === focus) s.add(l.from); if (l.from === focus) s.add(l.to); }
    return s;
  }, [focus, links]);

  return (
    <div className="board-wrap">
      <div className="lanes-head">
        {ORDER.map((s) => {
          const meta = SURFACES[s];
          const c = entries.filter((e) => (e.source ?? "code") === s).length;
          return (
            <div className="lane-title" key={s}>
              <span className="glyph" style={{ background: meta.color }} />
              {meta.label}
              <span className="count">{c}</span>
            </div>
          );
        })}
      </div>

      <div className="board" ref={boardRef}>
        <svg className="links">
          {links.map((l, i) => {
            const a = pos[l.from]; const b = pos[l.to];
            if (!a || !b) return null;
            const hot = connected && (connected.has(l.from) || connected.has(l.to));
            const cls = connected ? (hot ? "hot" : "dim") : "";
            const d = pathD(a, b);
            return (
              <g key={i} className={cls}>
                <path d={d} stroke={l.color} className={cls} />
                {hot && <circle r="3" fill={l.color}><animateMotion dur="1.5s" repeatCount="indefinite" path={d} /></circle>}
              </g>
            );
          })}
        </svg>

        {ORDER.map((s) => (
          <div className="lane" key={s}>
            {entries.filter((e) => (e.source ?? "code") === s).map((e) => {
              const dimmed = (filtering && !isMatch(e)) || (connected ? !connected.has(e.id) : false);
              const refT = (e.refs ?? []).map((r) => byId[r]).filter(Boolean) as ContextEntry[];
              return (
                <div
                  key={e.id}
                  ref={(el) => { if (el) cardRefs.current.set(e.id, el); else cardRefs.current.delete(e.id); }}
                  className={`card ${selectedId === e.id ? "sel" : ""} ${dimmed ? "dim" : ""}`}
                  style={{ "--accent": SURFACES[e.source ?? "code"].color } as React.CSSProperties}
                  onMouseEnter={() => setHoverId(e.id)}
                  onMouseLeave={() => setHoverId(null)}
                  onClick={() => onSelect(e.id)}
                >
                  <div className="row">
                    <span className="kind-tag">
                      <span className="kd" style={{ background: KINDS[e.kind].color }} />
                      {KINDS[e.kind].label}
                    </span>
                    <span className="cap-tag" title={CAPTURE[e.capture].hint}>{CAPTURE[e.capture].label}</span>
                    <span className="time">{relativeTime(e.createdAt)}</span>
                  </div>
                  <div className="title">{e.title ?? e.value}</div>
                  <div className="excerpt">{e.value}</div>
                  {refT.length > 0 && (
                    <div className="reflink">↳ continua de “{refT[0].title ?? "outra"}”{refT.length > 1 ? ` +${refT.length - 1}` : ""}</div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
