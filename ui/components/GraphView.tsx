"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  type ContextEntry,
  type SessionEntry,
  SURFACES,
  KINDS,
} from "@/lib/shared";

interface Node {
  id: string;
  kind: "session" | "entry";
  label: string;
  color: string;
  r: number;
  // parâmetros de flutuação orgânica (determinísticos por índice)
  fx: number; fy: number; phase: number; amp: number;
}
interface Pt { x: number; y: number; vx: number; vy: number }

export default function GraphView({
  entries,
  sessions,
  onSelectEntry,
  onSelectSession,
}: {
  entries: ContextEntry[];
  sessions: SessionEntry[];
  onSelectEntry: (id: string) => void;
  onSelectSession: (id: string) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 900, h: 560 });
  const [, force] = useState(0);
  const posRef = useRef<Map<string, Pt>>(new Map());
  const dragRef = useRef<string | null>(null);
  const clockRef = useRef(0);
  const alphaRef = useRef(1);
  const [hover, setHover] = useState<string | null>(null);

  const { nodes, links, sem } = useMemo(() => {
    const ns: Node[] = [];
    const seen = new Set<string>();
    const mk = (i: number, base: number) => ({
      fx: 0.5 + ((i * 7) % 5) * 0.12,
      fy: 0.4 + ((i * 3) % 5) * 0.11,
      phase: (i * 1.7) % (Math.PI * 2),
      amp: base + ((i * 5) % 3),
    });
    sessions.forEach((s, i) => {
      ns.push({ id: s.id, kind: "session", label: s.title, color: SURFACES[s.source]?.color ?? "#888", r: 11, ...mk(i, 7) });
      seen.add(s.id);
    });
    entries.forEach((e, i) => {
      ns.push({ id: e.id, kind: "entry", label: e.title ?? e.value, color: KINDS[e.kind]?.color ?? "#888", r: 6, ...mk(i + 3, 5) });
      seen.add(e.id);
    });
    const ls: { a: string; b: string; color: string }[] = [];
    for (const s of sessions) for (const c of s.contextIds) if (seen.has(c)) ls.push({ a: s.id, b: c, color: SURFACES[s.source]?.color ?? "#888" });
    for (const e of entries) for (const r of e.refs ?? []) if (seen.has(r)) ls.push({ a: e.id, b: r, color: KINDS[e.kind]?.color ?? "#888" });

    // conexões SEMÂNTICAS (derivadas ao vivo por cosine) — o cérebro se conecta sozinho
    const explicit = new Set(ls.map((l) => [l.a, l.b].sort().join("|")));
    const emb: { id: string; v: number[] }[] = [
      ...sessions.map((s) => ({ id: s.id, v: s.embedding })),
      ...entries.map((e) => ({ id: e.id, v: e.embedding })),
    ].filter((x): x is { id: string; v: number[] } => Array.isArray(x.v) && x.v.length > 0);
    const cos = (a: number[], b: number[]) => { let s = 0; const n = Math.min(a.length, b.length); for (let i = 0; i < n; i++) s += a[i] * b[i]; return s; };
    const TH = 0.86;
    const semBest = new Map<string, { other: string; score: number }[]>();
    for (let i = 0; i < emb.length; i++) for (let j = i + 1; j < emb.length; j++) {
      const sc = cos(emb[i].v, emb[j].v);
      if (sc < TH) continue;
      for (const [x, y] of [[i, j], [j, i]]) {
        const arr = semBest.get(emb[x].id) ?? [];
        arr.push({ other: emb[y].id, score: sc });
        semBest.set(emb[x].id, arr);
      }
    }
    const sem: { a: string; b: string }[] = [];
    const semSeen = new Set<string>();
    for (const [id, arr] of semBest) {
      arr.sort((p, q) => q.score - p.score);
      for (const { other } of arr.slice(0, 2)) {
        const key = [id, other].sort().join("|");
        if (explicit.has(key) || semSeen.has(key)) continue;
        semSeen.add(key);
        sem.push({ a: id, b: other });
      }
    }
    return { nodes: ns, links: ls, sem };
  }, [entries, sessions]);

  useEffect(() => {
    const measure = () => {
      const el = wrapRef.current;
      if (el) setSize({ w: el.clientWidth, h: Math.max(460, el.clientHeight) });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    const cx = size.w / 2, cy = size.h / 2;
    const m = posRef.current;
    nodes.forEach((n, i) => {
      if (!m.has(n.id)) {
        const ang = (i / Math.max(1, nodes.length)) * Math.PI * 2;
        m.set(n.id, { x: cx + Math.cos(ang) * 150, y: cy + Math.sin(ang) * 120, vx: 0, vy: 0 });
      }
    });
    for (const id of [...m.keys()]) if (!nodes.find((n) => n.id === id)) m.delete(id);
    alphaRef.current = 1; // reaquece ao mudar os dados
  }, [nodes, size.w, size.h]);

  // loop perpétuo: física acomoda, mas flutuação + partículas nunca param
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (!document.hidden) {
        clockRef.current += 0.016;
        const m = posRef.current;
        const cx = size.w / 2, cy = size.h / 2;
        const arr = nodes.map((n) => n.id);
        const a = alphaRef.current;
        if (a > 0.02 || dragRef.current) {
          for (let i = 0; i < arr.length; i++) {
            const p = m.get(arr[i])!;
            for (let j = i + 1; j < arr.length; j++) {
              const q = m.get(arr[j])!;
              let dx = p.x - q.x, dy = p.y - q.y;
              let d2 = dx * dx + dy * dy || 0.01;
              const f = (5200 * a) / d2;
              const d = Math.sqrt(d2), ux = dx / d, uy = dy / d;
              p.vx += ux * f; p.vy += uy * f; q.vx -= ux * f; q.vy -= uy * f;
            }
          }
          for (const l of links) {
            const p = m.get(l.a)!, q = m.get(l.b)!;
            if (!p || !q) continue;
            const dx = q.x - p.x, dy = q.y - p.y;
            const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
            const f = ((d - 100) * 0.02) * a, ux = dx / d, uy = dy / d;
            p.vx += ux * f; p.vy += uy * f; q.vx -= ux * f; q.vy -= uy * f;
          }
          for (const id of arr) {
            const p = m.get(id)!;
            if (dragRef.current === id) { p.vx = 0; p.vy = 0; continue; }
            p.vx += (cx - p.x) * 0.012 * a; p.vy += (cy - p.y) * 0.012 * a;
            p.vx *= 0.86; p.vy *= 0.86;
            p.x += p.vx; p.y += p.vy;
            p.x = Math.max(28, Math.min(size.w - 28, p.x));
            p.y = Math.max(28, Math.min(size.h - 28, p.y));
          }
          alphaRef.current = Math.max(0.015, a * 0.99);
        }
        force((f) => (f + 1) % 1_000_000);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [nodes, links, size.w, size.h]);

  function onDown(id: string, e: React.PointerEvent) {
    dragRef.current = id;
    alphaRef.current = Math.max(alphaRef.current, 0.5);
    (e.target as Element).setPointerCapture?.(e.pointerId);
  }
  function onMove(e: React.PointerEvent) {
    const id = dragRef.current;
    if (!id) return;
    const rect = (e.currentTarget as SVGElement).getBoundingClientRect();
    const p = posRef.current.get(id);
    if (p) { p.x = e.clientX - rect.left; p.y = e.clientY - rect.top; }
  }
  function onUp() { if (dragRef.current) { alphaRef.current = Math.max(alphaRef.current, 0.3); dragRef.current = null; } }

  const neighbors = useMemo(() => {
    if (!hover) return null;
    const s = new Set<string>([hover]);
    for (const l of links) { if (l.a === hover) s.add(l.b); if (l.b === hover) s.add(l.a); }
    return s;
  }, [hover, links]);

  // posição renderizada = física + flutuação orgânica (nunca para)
  const t = clockRef.current;
  const m = posRef.current;
  const rpos = (n: Node) => {
    const p = m.get(n.id);
    if (!p) return { x: size.w / 2, y: size.h / 2 };
    if (dragRef.current === n.id) return { x: p.x, y: p.y };
    return { x: p.x + Math.sin(t * n.fx + n.phase) * n.amp, y: p.y + Math.cos(t * n.fy + n.phase) * n.amp * 0.85 };
  };

  return (
    <div className="graph-wrap" ref={wrapRef}>
      <div className="graph-legend">
        <span className="gl"><i style={{ background: "var(--ink-soft)", borderRadius: "50%" }} /> sessão (hub)</span>
        {Object.entries(SURFACES).map(([k, v]) => (
          <span className="gl" key={k}><i style={{ background: v.color }} /> {v.label}</span>
        ))}
        <span className="gl"><i style={{ background: "transparent", borderTop: "2px dashed var(--accent)", width: 14, height: 0 }} /> conexão semântica</span>
        <span className="gl-hint">arraste · clique pra abrir</span>
      </div>
      <svg width="100%" height={size.h} viewBox={`0 0 ${size.w} ${size.h}`}
        onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp}>
        {sem.map((l, i) => {
          const na = nodes.find((n) => n.id === l.a), nb = nodes.find((n) => n.id === l.b);
          if (!na || !nb) return null;
          const a = rpos(na), b = rpos(nb);
          const dim = neighbors && !(neighbors.has(l.a) && neighbors.has(l.b));
          return <line key={`s${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--accent)" strokeWidth={1} strokeDasharray="2 5" opacity={dim ? 0.05 : 0.22} />;
        })}
        {links.map((l, i) => {
          const a = rpos(nodes.find((n) => n.id === l.a)!);
          const b = rpos(nodes.find((n) => n.id === l.b)!);
          if (!a || !b) return null;
          const hot = neighbors && neighbors.has(l.a) && neighbors.has(l.b);
          const op = neighbors ? (hot ? 0.75 : 0.07) : 0.26;
          // partícula viajando (sinapse): frac avança com o relógio
          const frac = ((t * 0.18 + i * 0.41) % 1 + 1) % 1;
          const px = a.x + (b.x - a.x) * frac, py = a.y + (b.y - a.y) * frac;
          return (
            <g key={i}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--ink-faint)" strokeWidth={hot ? 1.6 : 1} opacity={op} />
              <circle cx={px} cy={py} r={hot ? 2.6 : 1.8} fill={l.color} opacity={neighbors ? (hot ? 0.95 : 0.12) : 0.6} />
            </g>
          );
        })}
        {nodes.map((n) => {
          const p = rpos(n);
          const dim = neighbors ? !neighbors.has(n.id) : false;
          const isHub = n.kind === "session";
          const pulse = isHub ? n.r + 6 + Math.sin(t * 1.6 + n.phase) * 3 : 0;
          return (
            <g key={n.id} transform={`translate(${p.x},${p.y})`} opacity={dim ? 0.22 : 1}
              style={{ cursor: "pointer" }}
              onPointerDown={(e) => onDown(n.id, e)}
              onMouseEnter={() => setHover(n.id)}
              onMouseLeave={() => setHover(null)}
              onClick={() => (isHub ? onSelectSession(n.id) : onSelectEntry(n.id))}>
              {isHub && <circle r={pulse} fill={n.color} opacity={0.1} />}
              {(hover === n.id) && <circle r={n.r + 4} fill="none" stroke={n.color} strokeWidth={1} opacity={0.5} />}
              <circle r={n.r} fill={n.color} stroke="var(--bg)" strokeWidth={isHub ? 2.5 : 1.5} />
              {(isHub || hover === n.id) && (
                <text x={n.r + 6} y={4} fontSize={isHub ? 12 : 11} fill="var(--ink)" style={{ pointerEvents: "none" }}>
                  {n.label.length > 32 ? n.label.slice(0, 31) + "…" : n.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
